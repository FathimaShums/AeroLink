const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");
const { GetCommand, PutCommand, UpdateCommand, ScanCommand } = require("@aws-sdk/lib-dynamodb");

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

const TABLE_NAME = "aerolink-flights";

// --- Swagger Configuration ---
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "AeroLink Flight Service",
      version: "1.0.0",
      description: "Flight details, creation, and seat management service"
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3002}`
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
 *         description: Flight Service is healthy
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
 * /flights:
 *   get:
 *     summary: List all flights
 *     responses:
 *       200:
 *         description: Successfully retrieved all flights
 */
app.get("/flights", async (req, res, next) => {
  try {
    const { Items } = await docClient.send(new ScanCommand({
      TableName: TABLE_NAME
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
 * /flights/{id}:
 *   get:
 *     summary: Get flight details
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Flight details retrieved
 *       404:
 *         description: Flight not found
 */
app.get("/flights/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { flightId: id }
    }));

    if (!Item) {
      return res.status(404).json({
        success: false,
        error: { message: "Flight not found", status: 404 }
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
 * /flights:
 *   post:
 *     summary: Create a new flight (Staff/Admin only)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - flightNumber
 *               - origin
 *               - destination
 *               - departureTime
 *               - capacity
 *               - price
 *             properties:
 *               flightNumber:
 *                 type: string
 *               origin:
 *                 type: string
 *               destination:
 *                 type: string
 *               departureTime:
 *                 type: string
 *               capacity:
 *                 type: number
 *               price:
 *                 type: number
 *     responses:
 *       201:
 *         description: Flight created successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Passenger cannot create flights)
 */
app.post("/flights", authenticateJWT, requireRole(["staff", "admin"]), async (req, res, next) => {
  try {
    const { flightNumber, origin, destination, departureTime, capacity, price } = req.body;
    if (!flightNumber || !origin || !destination || !departureTime || !capacity || !price) {
      return res.status(400).json({
        success: false,
        error: { message: "Missing required flight parameters", status: 400 }
      });
    }

    const flightId = `FL-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const flightItem = {
      flightId,
      flightNumber,
      origin,
      destination,
      departureTime,
      capacity: Number(capacity),
      availableSeats: Number(capacity),
      price: Number(price),
      createdAt: new Date().toISOString()
    };

    await docClient.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: flightItem
    }));

    logger.info(`Flight created successfully: ${flightId}`);
    res.status(201).json({
      success: true,
      data: flightItem
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /flights/{id}/seats:
 *   put:
 *     summary: Update seat availability (Reserve/Release)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - action
 *               - count
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [reserve, release]
 *               count:
 *                 type: number
 *     responses:
 *       200:
 *         description: Seat availability updated successfully
 *       400:
 *         description: Invalid action or not enough seats
 *       404:
 *         description: Flight not found
 */
app.put("/flights/:id/seats", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, count } = req.body;

    if (!action || !count || count <= 0) {
      return res.status(400).json({
        success: false,
        error: { message: "Invalid parameters. Action must be 'reserve' or 'release', count must be positive.", status: 400 }
      });
    }

    let updateExpression = "";
    let conditionExpression = "";
    let expressionAttributeValues = {
      ":count": Number(count)
    };

    if (action === "reserve") {
      updateExpression = "SET availableSeats = availableSeats - :count";
      conditionExpression = "availableSeats >= :count";
    } else if (action === "release") {
      updateExpression = "SET availableSeats = availableSeats + :count";
      conditionExpression = "attribute_exists(flightId)";
    } else {
      return res.status(400).json({
        success: false,
        error: { message: "Invalid action. Must be 'reserve' or 'release'", status: 400 }
      });
    }

    const { Attributes } = await docClient.send(new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { flightId: id },
      UpdateExpression: updateExpression,
      ConditionExpression: conditionExpression,
      ExpressionAttributeValues: expressionAttributeValues,
      ReturnValues: "ALL_NEW"
    }));

    logger.info(`Flight seats updated. Flight: ${id}, Action: ${action}, Count: ${count}`);
    res.json({
      success: true,
      data: Attributes
    });
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return res.status(400).json({
        success: false,
        error: { message: "Transaction failed. Flight does not exist or not enough seats available.", status: 400 }
      });
    }
    next(error);
  }
});

app.use(errorHandler);

module.exports = app;
