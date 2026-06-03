require("dotenv").config();
const app = require("./app");
const logger = require("./config/logger");
const { startListening } = require("./workers/sqsListener");

const PORT = process.env.PORT || 3005;

app.listen(PORT, () => {
  logger.info(`Check-in Service listening on port ${PORT}`);
  
  // Launch the background SQS polling process asynchronously
  startListening().catch(err => {
    logger.error(`Failed to initialize background SQS worker: ${err.message}`);
  });
});
