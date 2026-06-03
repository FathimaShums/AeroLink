const { ReceiveMessageCommand, DeleteMessageCommand } = require("@aws-sdk/client-sqs");
const { PutCommand } = require("@aws-sdk/lib-dynamodb");
const { sqsClient, docClient } = require("../config/db");
const logger = require("../config/logger");

const QUEUE_URL = process.env.SQS_QUEUE_URL;
const TABLE_NAME = "aerolink-baggage";

const startListening = async () => {
  if (!QUEUE_URL) {
    logger.warn("SQS_QUEUE_URL is not set. Worker will not start polling SQS.");
    return;
  }

  logger.info(`Starting Baggage SQS Worker on queue: ${QUEUE_URL}`);
  
  while (true) {
    try {
      const data = await sqsClient.send(new ReceiveMessageCommand({
        QueueUrl: QUEUE_URL,
        MaxNumberOfMessages: 5,
        WaitTimeSeconds: 5
      }));

      if (data.Messages) {
        for (const message of data.Messages) {
          logger.info(`Baggage Service received SQS Message: ${message.MessageId}`);
          
          let snsMessage;
          try {
            const body = JSON.parse(message.Body);
            snsMessage = body.Message ? JSON.parse(body.Message) : body;
          } catch (err) {
            logger.error(`Error parsing message body: ${err.message}`);
            continue;
          }

          const { bookingId, passengerName } = snsMessage;

          if (bookingId) {
            logger.info(`Pre-registering baggage placeholder for booking: ${bookingId}`);
            const baggageId = `BAG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
            
            await docClient.send(new PutCommand({
              TableName: TABLE_NAME,
              Item: {
                baggageId,
                bookingId,
                passengerName,
                status: "PENDING_REGISTRATION",
                weight: 0,
                tagNumber: "PENDING",
                createdAt: new Date().toISOString()
              }
            }));
          }

          // Delete from queue
          await sqsClient.send(new DeleteMessageCommand({
            QueueUrl: QUEUE_URL,
            ReceiptHandle: message.ReceiptHandle
          }));
          logger.info(`Successfully deleted baggage pre-registration message from SQS`);
        }
      }
    } catch (error) {
      logger.error(`Error in Baggage SQS Listener loop: ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
};

module.exports = { startListening };
