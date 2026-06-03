const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");
const { PutCommand, QueryCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

const { docClient } = require("./config/db");
const logger = require("./config/logger");
const errorHandler = require("./middleware/errorHandler");
const { authenticateJWT, requireRole } = require("./middleware/auth");

const app = express();
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  logger.info({ method: req.method, url: req.url, body: req.body });
  next();
});

const TABLE_NAME = "aerolink-baggage";

// --- Swagger Configuration ---
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "AeroLink Baggage Service",
      version: "1.0.0",
      description: "Baggage tracking, registration, and status updating service"
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3006}`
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
 *         description: Baggage Service is healthy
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
 * /baggage/{bookingId}:
 *   get:
 *     summary: Get baggage items for a booking
 *     parameters:
 *       - in: path
 *         name: bookingId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Retrieve baggage items
 *       404:
 *         description: Booking not found or has no bags
 */
app.get("/baggage/:bookingId", async (req, res, next) => {
  try {
    const { bookingId } = req.params;

    const { Items } = await docClient.send(new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: "bookingId-index",
      KeyConditionExpression: "bookingId = :bId",
      ExpressionAttributeValues: {
        ":bId": bookingId
      }
    }));

    res.json({
      success: true,
      data: Items || []
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /baggage:
 *   post:
 *     summary: Register baggage for a booking
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - bookingId
 *               - weight
 *               - tagNumber
 *             properties:
 *               bookingId:
 *                 type: string
 *               weight:
 *                 type: number
 *               tagNumber:
 *                 type: string
 *     responses:
 *       201:
 *         description: Baggage registered successfully
 *       400:
 *         description: Missing fields
 */
app.post("/baggage", async (req, res, next) => {
  try {
    const { bookingId, weight, tagNumber } = req.body;

    if (!bookingId || weight === undefined || !tagNumber) {
      return res.status(400).json({
        success: false,
        error: { message: "bookingId, weight, and tagNumber are required", status: 400 }
      });
    }

    const baggageId = `BAG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    const baggageItem = {
      baggageId,
      bookingId,
      weight: Number(weight),
      tagNumber,
      status: "REGISTERED",
      createdAt: new Date().toISOString()
    };

    await docClient.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: baggageItem
    }));

    logger.info(`Baggage registered manually. BaggageId: ${baggageId}, BookingId: ${bookingId}`);
    res.status(201).json({
      success: true,
      data: baggageItem
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /baggage/{id}/status:
 *   put:
 *     summary: Update baggage status (Staff/Admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [REGISTERED, CHECKED_IN, IN_TRANSIT, CLAIMED]
 *     responses:
 *       200:
 *         description: Baggage status updated successfully
 *       400:
 *         description: Invalid parameters
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Baggage not found
 */
app.put("/baggage/:id/status", authenticateJWT, requireRole(["staff", "admin"]), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["REGISTERED", "CHECKED_IN", "IN_TRANSIT", "CLAIMED"].includes(status)) {
      return res.status(400).json({
        success: false,
        error: { message: "Invalid status value", status: 400 }
      });
    }

    const result = await docClient.send(new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { baggageId: id },
      UpdateExpression: "SET #st = :status, updatedAt = :time",
      ConditionExpression: "attribute_exists(baggageId)",
      ExpressionAttributeNames: { "#st": "status" },
      ExpressionAttributeValues: {
        ":status": status,
        ":time": new Date().toISOString()
      },
      ReturnValues: "ALL_NEW"
    }));

    logger.info(`Baggage status updated. BaggageId: ${id}, Status: ${status}`);
    res.json({
      success: true,
      data: result.Attributes
    });
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return res.status(404).json({
        success: false,
        error: { message: "Baggage item not found", status: 404 }
      });
    }
    next(error);
  }
});

app.use(errorHandler);

module.exports = app;
