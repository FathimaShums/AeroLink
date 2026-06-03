const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");

const logger = require("./config/logger");
const errorHandler = require("./middleware/errorHandler");

const app = express();
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  logger.info({ method: req.method, url: req.url, body: req.body });
  next();
});

// --- Swagger Configuration ---
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "AeroLink Notification Service",
      version: "1.0.0",
      description: "Asynchronous notification processor worker and service health verification"
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3007}`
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
 *         description: Notification Service is healthy
 */
app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use(errorHandler);

module.exports = app;
