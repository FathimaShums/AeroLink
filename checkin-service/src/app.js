const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");
const { GetCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

const { docClient } = require("./config/db");
const logger = require("./config/logger");
const errorHandler = require("./middleware/errorHandler");
const { authenticateJWT } = require("./middleware/auth");

const app = express();
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  logger.info({ method: req.method, url: req.url, body: req.body });
  next();
});

const TABLE_NAME = "aerolink-checkins";

// --- Swagger Configuration ---
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "AeroLink Check-in Service",
      version: "1.0.0",
      description: "Passenger check-in and boarding pass management service"
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3005}`
      }
    ]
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
 *         description: Check-in Service is healthy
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
 * /checkin/{bookingId}:
 *   get:
 *     summary: Get check-in status and details
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Check-in status retrieved
 *       404:
 *         description: Check-in record not found
 */
app.get("/checkin/:bookingId", async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { bookingId }
    }));

    if (!Item) {
      return res.status(404).json({
        success: false,
        error: { message: "Check-in details not found for this bookingId. Verify SQS sync or booking state.", status: 404 }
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
 * /checkin:
 *   post:
 *     summary: Check-in passenger and generate boarding pass
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - bookingId
 *               - seatNumber
 *             properties:
 *               bookingId:
 *                 type: string
 *               seatNumber:
 *                 type: string
 *     responses:
 *       200:
 *         description: Check-in complete, boarding pass generated
 *       400:
 *         description: Missing parameters or check-in already completed
 *       404:
 *         description: Booking not found
 */
app.post("/checkin", async (req, res, next) => {
  try {
    const { bookingId, seatNumber } = req.body;

    if (!bookingId || !seatNumber) {
      return res.status(400).json({
        success: false,
        error: { message: "bookingId and seatNumber are required", status: 400 }
      });
    }

    // 1. Fetch pre-existing record (populated by SQS)
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { bookingId }
    }));

    if (!Item) {
      return res.status(404).json({
        success: false,
        error: { message: "Booking record not registered in check-in system yet.", status: 404 }
      });
    }

    if (Item.status === "COMPLETED") {
      return res.status(400).json({
        success: false,
        error: { message: "Passenger is already checked in.", status: 400 }
      });
    }

    // 2. Generate Boarding Pass
    const boardingPass = `BP-${Item.flightId || "FL"}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    // 3. Update status to COMPLETED
    const result = await docClient.send(new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { bookingId },
      UpdateExpression: "SET #st = :status, seatNumber = :seat, boardingPass = :bp, checkedInAt = :time",
      ExpressionAttributeNames: { "#st": "status" },
      ExpressionAttributeValues: {
        ":status": "COMPLETED",
        ":seat": seatNumber,
        ":bp": boardingPass,
        ":time": new Date().toISOString()
      },
      ReturnValues: "ALL_NEW"
    }));

    logger.info(`Check-in completed successfully for Booking: ${bookingId}, Seat: ${seatNumber}`);
    res.status(200).json({
      success: true,
      data: result.Attributes
    });

  } catch (error) {
    next(error);
  }
});

app.use(errorHandler);

module.exports = app;
