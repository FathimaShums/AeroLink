require("dotenv").config();
const app = require("./app");
const logger = require("./config/logger");
const { startListening } = require("./workers/sqsListener");

const PORT = process.env.PORT || 3007;

app.listen(PORT, () => {
  logger.info(`Notification Service listening on port ${PORT}`);
  
  startListening().catch(err => {
    logger.error(`Failed to initialize background SQS worker: ${err.message}`);
  });
});
