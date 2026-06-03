const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");
const { GetCommand, PutCommand } = require("@aws-sdk/lib-dynamodb");

const { docClient } = require("./config/db");
const logger = require("./config/logger");
const errorHandler = require("./middleware/errorHandler");
const { authenticateJWT } = require("./middleware/auth");

const app = express();
app.use(express.json());

// Log every incoming request
app.use((req, res, next) => {
  logger.info({ method: req.method, url: req.url, body: req.body });
  next();
});

const JWT_SECRET = process.env.JWT_SECRET || "aerolink-super-secret-key-2026";
const TABLE_NAME = "aerolink-users";

// --- Swagger Configuration ---
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "AeroLink Auth Service",
      version: "1.0.0",
      description: "Authentication Service for AeroLink"
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3001}`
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
 *         description: Service is healthy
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
 * /auth/register:
 *   post:
 *     summary: Register a new user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *               - role
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [passenger, staff, admin]
 *     responses:
 *       201:
 *         description: User registered successfully
 *       400:
 *         description: User already exists or bad input
 */
app.post("/auth/register", async (req, res, next) => {
  try {
    const { username, password, role } = req.body;
    if (!username || !password || !role) {
      return res.status(400).json({
        success: false,
        error: { message: "Username, password, and role are required", status: 400 }
      });
    }

    if (!["passenger", "staff", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        error: { message: "Invalid role. Role must be passenger, staff, or admin", status: 400 }
      });
    }

    // Check if user already exists
    const getParam = {
      TableName: TABLE_NAME,
      Key: { username }
    };
    const { Item } = await docClient.send(new GetCommand(getParam));
    if (Item) {
      return res.status(400).json({
        success: false,
        error: { message: "Username already exists", status: 400 }
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Save to DynamoDB
    const userItem = {
      username,
      passwordHash,
      role,
      createdAt: new Date().toISOString()
    };

    await docClient.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: userItem
    }));

    logger.info(`User registered successfully: ${username}`);
    res.status(201).json({
      success: true,
      data: { username, role }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /auth/login:
 *   post:
 *     summary: Log in and get JWT token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Logged in successfully, returns JWT
 *       401:
 *         description: Invalid credentials
 */
app.post("/auth/login", async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: { message: "Username and password are required", status: 400 }
      });
    }

    const { Item } = await docClient.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { username }
    }));

    if (!Item) {
      return res.status(401).json({
        success: false,
        error: { message: "Invalid credentials", status: 401 }
      });
    }

    const isMatch = await bcrypt.compare(password, Item.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: { message: "Invalid credentials", status: 401 }
      });
    }

    // Generate JWT
    const token = jwt.sign(
      { username: Item.username, role: Item.role },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    logger.info(`User logged in successfully: ${username}`);
    res.json({
      success: true,
      data: {
        token,
        username: Item.username,
        role: Item.role
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /auth/validate:
 *   post:
 *     summary: Validate a JWT token
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Token is valid
 *       401:
 *         description: Invalid or missing token
 */
app.post("/auth/validate", authenticateJWT, (req, res) => {
  res.json({
    success: true,
    data: req.user
  });
});

app.use(errorHandler);

module.exports = app;
