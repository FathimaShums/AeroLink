const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");
const { GetCommand, PutCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");
const { PublishCommand } = require("@aws-sdk/client-sns");

const { docClient, snsClient } = require("./config/db");
const logger = require("./config/logger");
const errorHandler = require("./middleware/errorHandler");
const { authenticateJWT } = require("./middleware/auth");
const { flightBreaker, paymentBreaker } = require("./services/circuitBreaker");

const app = express();
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  logger.info({ method: req.method, url: req.url, body: req.body });
  next();
});

const TABLE_NAME = "aerolink-bookings";
const FLIGHT_SERVICE_URL = process.env.FLIGHT_SERVICE_URL || "http://localhost:3002";
const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || "http://localhost:3004";
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN || "arn:aws:sns:us-east-1:000000000000:booking-confirmed";

// --- Swagger Configuration ---
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "AeroLink Booking Service",
      version: "1.0.0",
      description: "Booking management and Saga Orchestrator service"
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3003}`
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT"
        }
      }
    }
  },
  apis: [__filename]
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocs));

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Health Check
 *     responses:
 *       200:
 *         description: Booking Service is healthy
 */
app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

/**
 * @openapi
 * /bookings/{id}:
 *   get:
 *     summary: Get booking details
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Booking details retrieved
 *       404:
 *         description: Booking not found
 */
app.get("/bookings/:id", authenticateJWT, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { bookingId: id }
    }));

    if (!Item) {
      return res.status(404).json({
        success: false,
        error: { message: "Booking not found", status: 404 }
      });
    }

    res.json({
      success: true,
      data: Item
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /bookings:
 *   post:
 *     summary: Create a booking (Saga orchestrator)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - flightId
 *               - passengerName
 *               - seatCount
 *             properties:
 *               flightId:
 *                 type: string
 *               passengerName:
 *                 type: string
 *               seatCount:
 *                 type: number
 *     responses:
 *       201:
 *         description: Booking confirmed
 *       400:
 *         description: Error reserving seats or processing payment
 */
app.post("/bookings", authenticateJWT, async (req, res, next) => {
  const bookingId = `BK-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const { flightId, passengerName, seatCount } = req.body;

  if (!flightId || !passengerName || !seatCount || seatCount <= 0) {
    return res.status(400).json({
      success: false,
      error: { message: "Missing or invalid parameters", status: 400 }
    });
  }

  let seatReserved = false;
  let paymentCharged = false;
  let transactionId = null;
  let flightPrice = 0;

  try {
    // 1. Get Flight price & check seats
    logger.info(`Checking flight: ${flightId}`);
    let flightData;
    try {
      flightData = await flightBreaker.fire({
        method: "GET",
        url: `${FLIGHT_SERVICE_URL}/flights/${flightId}`
      });
    } catch (err) {
      throw new Error(`Flight Service unavailable: ${err.message}`);
    }

    if (!flightData.success || !flightData.data) {
      return res.status(404).json({
        success: false,
        error: { message: "Flight not found", status: 404 }
      });
    }

    flightPrice = flightData.data.price;
    const totalAmount = flightPrice * seatCount;

    // 2. Reserve seats in Flight Service
    logger.info(`Reserving ${seatCount} seats on flight ${flightId}`);
    try {
      await flightBreaker.fire({
        method: "PUT",
        url: `${FLIGHT_SERVICE_URL}/flights/${flightId}/seats`,
        data: { action: "reserve", count: seatCount }
      });
      seatReserved = true;
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: { message: `Failed to reserve seats: ${err.message}`, status: 400 }
      });
    }

    // 3. Process payment in Payment Service
    const idempotencyKey = `idemp-${bookingId}`;
    logger.info(`Charging total amount ${totalAmount} for booking ${bookingId}`);
    let paymentData;
    try {
      paymentData = await paymentBreaker.fire({
        method: "POST",
        url: `${PAYMENT_SERVICE_URL}/payments`,
        data: {
          bookingId,
          amount: totalAmount,
          paymentMethod: "CREDIT_CARD",
          idempotencyKey
        },
        headers: {
          "X-Force-Payment-Success": "true" // Optional validation header
        }
      });
      
      if (!paymentData.success) {
        throw new Error(paymentData.error?.message || "Payment declined");
      }

      transactionId = paymentData.data.transactionId;
      paymentCharged = true;
    } catch (err) {
      logger.error(`Payment failed: ${err.message}. Initiating Saga rollback...`);
      throw err; // Trigger Saga compensation in catch block
    }

    // 4. Create confirmed booking record
    const bookingItem = {
      bookingId,
      flightId,
      passengerName,
      seatCount: Number(seatCount),
      price: totalAmount,
      transactionId,
      status: "CONFIRMED",
      username: req.user.username,
      createdAt: new Date().toISOString()
    };

    await docClient.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: bookingItem
    }));

    // 5. Publish Event to SNS topic 'booking-confirmed'
    logger.info(`Publishing booking-confirmed event to SNS for booking: ${bookingId}`);
    try {
      await snsClient.send(new PublishCommand({
        TopicArn: SNS_TOPIC_ARN,
        Message: JSON.stringify({
          bookingId,
          flightId,
          passengerName,
          seatCount: Number(seatCount),
          price: totalAmount,
          transactionId,
          username: req.user.username,
          timestamp: new Date().toISOString()
        })
      }));
    } catch (snsErr) {
      logger.error(`Failed to publish event to SNS: ${snsErr.message}`);
      // Don't fail the REST response, since booking is committed and payment processed.
    }

    res.status(201).json({
      success: true,
      data: bookingItem
    });

  } catch (sagaError) {
    // --- Saga Compensation ---
    logger.warn(`Saga Compensation initiated for Booking ${bookingId}`);

    if (seatReserved) {
      logger.info(`Saga Rollback: Releasing ${seatCount} seats on flight ${flightId}`);
      try {
        await flightBreaker.fire({
          method: "PUT",
          url: `${FLIGHT_SERVICE_URL}/flights/${flightId}/seats`,
          data: { action: "release", count: seatCount }
        });
      } catch (rollbackErr) {
        logger.error(`CRITICAL: Saga seat rollback failed: ${rollbackErr.message}`);
      }
    }

    // Save failed booking record for audit
    try {
      const failedBooking = {
        bookingId,
        flightId,
        passengerName,
        seatCount: Number(seatCount),
        price: flightPrice * seatCount,
        status: "FAILED",
        failureReason: sagaError.message,
        username: req.user.username,
        createdAt: new Date().toISOString()
      };
      await docClient.send(new PutCommand({
        TableName: TABLE_NAME,
        Item: failedBooking
      }));
    } catch (dbErr) {
      logger.error(`Failed to save FAILED booking record: ${dbErr.message}`);
    }

    res.status(400).json({
      success: false,
      error: { message: `Booking failed: ${sagaError.message}`, status: 400 }
    });
  }
});

/**
 * @openapi
 * /bookings/{id}:
 *   delete:
 *     summary: Cancel a booking (Compensating transactions)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Booking cancelled and refunded successfully
 *       404:
 *         description: Booking not found
 */
app.delete("/bookings/:id", authenticateJWT, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Fetch booking details first
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { bookingId: id }
    }));

    if (!Item) {
      return res.status(404).json({
        success: false,
        error: { message: "Booking not found", status: 404 }
      });
    }

    if (Item.status === "CANCELLED") {
      return res.status(400).json({
        success: false,
        error: { message: "Booking is already cancelled", status: 400 }
      });
    }

    // Update booking status to CANCELLED
    await docClient.send(new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { bookingId: id },
      UpdateExpression: "SET #st = :status",
      ExpressionAttributeNames: { "#st": "status" },
      ExpressionAttributeValues: { ":status": "CANCELLED" }
    }));

    // Compensating Action 1: Release Seats
    logger.info(`Compensating booking cancel: Releasing ${Item.seatCount} seats for flight ${Item.flightId}`);
    try {
      await flightBreaker.fire({
        method: "PUT",
        url: `${FLIGHT_SERVICE_URL}/flights/${Item.flightId}/seats`,
        data: { action: "release", count: Item.seatCount }
      });
    } catch (err) {
      logger.error(`Error releasing seats during cancellation: ${err.message}`);
    }

    // Compensating Action 2: Refund Payment
    if (Item.transactionId) {
      logger.info(`Compensating booking cancel: Refunding transaction ${Item.transactionId}`);
      try {
        await paymentBreaker.fire({
          method: "POST",
          url: `${PAYMENT_SERVICE_URL}/payments/refund`,
          data: { transactionId: Item.transactionId }
        });
      } catch (err) {
        logger.error(`Error processing refund during cancellation: ${err.message}`);
      }
    }

    res.json({
      success: true,
      message: "Booking successfully cancelled and components rolled back."
    });

  } catch (error) {
    next(error);
  }
});

app.use(errorHandler);

module.exports = app;
