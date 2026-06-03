const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");
const { PutCommand, ScanCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");

const { docClient } = require("./config/db");
const logger = require("./config/logger");
const errorHandler = require("./middleware/errorHandler");
const { encrypt, decrypt } = require("./utils/crypto");

const app = express();
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  logger.info({ method: req.method, url: req.url, body: req.body });
  next();
});

const TABLE_NAME = "aerolink-payments";

// --- Swagger Configuration ---
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "AeroLink Payment Service",
      version: "1.0.0",
      description: "Payment processing and refund service with at-rest encryption and idempotency protection"
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3004}`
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
 *         description: Payment Service is healthy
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
 * /payments:
 *   post:
 *     summary: Process a payment
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - bookingId
 *               - amount
 *               - paymentMethod
 *               - idempotencyKey
 *             properties:
 *               bookingId:
 *                 type: string
 *               amount:
 *                 type: number
 *               paymentMethod:
 *                 type: string
 *               idempotencyKey:
 *                 type: string
 *     responses:
 *       200:
 *         description: Payment processed successfully
 *       400:
 *         description: Invalid parameters or charge declined
 */
app.post("/payments", async (req, res, next) => {
  try {
    const { bookingId, amount, paymentMethod, idempotencyKey } = req.body;

    if (!bookingId || !amount || !paymentMethod || !idempotencyKey) {
      return res.status(400).json({
        success: false,
        error: { message: "Missing required payment fields", status: 400 }
      });
    }

    // 1. Check Idempotency Key
    logger.info(`Checking idempotency key: ${idempotencyKey}`);
    const scanResult = await docClient.send(new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: "idempotencyKey = :idKey",
      ExpressionAttributeValues: {
        ":idKey": idempotencyKey
      }
    }));

    if (scanResult.Items && scanResult.Items.length > 0) {
      logger.info(`Idempotent request matched. Returning previous charge: ${scanResult.Items[0].transactionId}`);
      const matched = scanResult.Items[0];
      return res.json({
        success: true,
        data: {
          transactionId: matched.transactionId,
          bookingId: matched.bookingId,
          amount: Number(matched.amount),
          status: matched.status,
          decryptedDetails: {
            paymentMethod: decrypt(matched.encryptedPaymentMethod)
          }
        }
      });
    }

    // 2. Simulate Success/Decline Rate
    const forceSuccess = req.headers["x-force-payment-success"] === "true";
    const paymentSuccess = forceSuccess || Math.random() < 0.95;

    if (!paymentSuccess) {
      logger.warn(`Simulated payment decline for booking: ${bookingId}`);
      return res.status(400).json({
        success: false,
        error: { message: "Payment declined by credit network.", status: 400 }
      });
    }

    // 3. Encrypt sensitive details at rest
    const encryptedPaymentMethod = encrypt(paymentMethod);
    const transactionId = `TX-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const transactionItem = {
      transactionId,
      bookingId,
      amount: Number(amount),
      status: "SUCCEEDED",
      idempotencyKey,
      encryptedPaymentMethod,
      createdAt: new Date().toISOString()
    };

    await docClient.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: transactionItem
    }));

    logger.info(`Payment processed successfully. Transaction: ${transactionId}`);
    res.status(200).json({
      success: true,
      data: {
        transactionId,
        bookingId,
        amount,
        status: "SUCCEEDED"
      }
    });

  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /payments/refund:
 *   post:
 *     summary: Process a refund
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - transactionId
 *             properties:
 *               transactionId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Refund successful
 *       400:
 *         description: Transaction not found
 */
app.post("/payments/refund", async (req, res, next) => {
  try {
    const { transactionId } = req.body;

    if (!transactionId) {
      return res.status(400).json({
        success: false,
        error: { message: "transactionId is required", status: 400 }
      });
    }

    logger.info(`Processing refund for transaction: ${transactionId}`);

    const result = await docClient.send(new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { transactionId },
      UpdateExpression: "SET #st = :status",
      ConditionExpression: "attribute_exists(transactionId)",
      ExpressionAttributeNames: { "#st": "status" },
      ExpressionAttributeValues: { ":status": "REFUNDED" },
      ReturnValues: "ALL_NEW"
    }));

    logger.info(`Transaction ${transactionId} refunded successfully.`);
    res.json({
      success: true,
      data: result.Attributes
    });

  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return res.status(400).json({
        success: false,
        error: { message: "Transaction not found", status: 400 }
      });
    }
    next(error);
  }
});

app.use(errorHandler);

module.exports = app;
