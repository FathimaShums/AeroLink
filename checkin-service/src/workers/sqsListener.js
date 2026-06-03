const { ReceiveMessageCommand, DeleteMessageCommand } = require("@aws-sdk/client-sqs");
const { PutCommand } = require("@aws-sdk/lib-dynamodb");
const { sqsClient, docClient } = require("../config/db");
const logger = require("../config/logger");

const QUEUE_URL = process.env.SQS_QUEUE_URL;
const TABLE_NAME = "aerolink-checkins";

const startListening = async () => {
  if (!QUEUE_URL) {
    logger.warn("SQS_QUEUE_URL is not set. Worker will not start polling SQS.");
    return;
  }

  logger.info(`Starting SQS Worker on queue: ${QUEUE_URL}`);
  
  // Continuous background polling loop
  while (true) {
    try {
      const data = await sqsClient.send(new ReceiveMessageCommand({
        QueueUrl: QUEUE_URL,
        MaxNumberOfMessages: 5,
        WaitTimeSeconds: 5 // Long polling for efficiency
      }));

      if (data.Messages) {
        for (const message of data.Messages) {
          logger.info(`Received SQS Message: ${message.MessageId}`);
          
          let snsMessage;
          try {
            const body = JSON.parse(message.Body);
            // SQS body can contain standard payload or JSON-wrapped SNS message
            snsMessage = body.Message ? JSON.parse(body.Message) : body;
          } catch (err) {
            logger.error(`Error parsing message body: ${err.message}`);
            continue;
          }

          const { bookingId, flightId, passengerName, seatCount } = snsMessage;

          if (bookingId) {
            logger.info(`Processing pre-checkin for booking: ${bookingId}`);
            await docClient.send(new PutCommand({
              TableName: TABLE_NAME,
              Item: {
                bookingId,
                flightId,
                passengerName,
                seatCount: Number(seatCount || 1),
                status: "PENDING_CHECKIN",
                createdAt: new Date().toISOString()
              }
            }));
          }

          // Delete processed message from SQS Queue
          await sqsClient.send(new DeleteMessageCommand({
            QueueUrl: QUEUE_URL,
            ReceiptHandle: message.ReceiptHandle
          }));
          logger.info(`Successfully deleted message ${message.MessageId} from SQS`);
        }
      }
    } catch (error) {
      logger.error(`Error in SQS Listener loop: ${error.message}`);
      // Backoff on error
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
};

module.exports = { startListening };
