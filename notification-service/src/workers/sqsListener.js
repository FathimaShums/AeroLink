const { ReceiveMessageCommand, DeleteMessageCommand } = require("@aws-sdk/client-sqs");
const { PutCommand } = require("@aws-sdk/lib-dynamodb");
const { SendEmailCommand } = require("@aws-sdk/client-ses");
const { PublishCommand } = require("@aws-sdk/client-sns");
const { sqsClient, docClient, sesClient, snsClient } = require("../config/db");
const logger = require("../config/logger");

const QUEUE_URL = process.env.SQS_QUEUE_URL;
const TABLE_NAME = "aerolink-notifications";

const startListening = async () => {
  if (!QUEUE_URL) {
    logger.warn("SQS_QUEUE_URL is not set. Worker will not poll notifications.");
    return;
  }

  logger.info(`Starting Notification SQS Worker on queue: ${QUEUE_URL}`);
  
  while (true) {
    try {
      const data = await sqsClient.send(new ReceiveMessageCommand({
        QueueUrl: QUEUE_URL,
        MaxNumberOfMessages: 5,
        WaitTimeSeconds: 5
      }));

      if (data.Messages) {
        for (const message of data.Messages) {
          logger.info(`Notification Service received message: ${message.MessageId}`);
          
          let snsMessage;
          try {
            const body = JSON.parse(message.Body);
            snsMessage = body.Message ? JSON.parse(body.Message) : body;
          } catch (err) {
            logger.error(`Error parsing message body: ${err.message}`);
            continue;
          }

          const { bookingId, passengerName, flightId, price } = snsMessage;

          if (bookingId) {
            logger.info(`Sending mock email & SMS notifications for booking: ${bookingId}`);
            
            const emailAddress = `${passengerName.replace(/\s+/g, "").toLowerCase()}@example.com`;
            const phoneNumber = "+15550199234"; // Mock phone
            
            // 1. Send Mock SES Email
            try {
              await sesClient.send(new SendEmailCommand({
                Source: "noreply@aerolink.com",
                Destination: { ToAddresses: [emailAddress] },
                Message: {
                  Subject: { Data: `AeroLink Booking Confirmed: ${bookingId}` },
                  Body: {
                    Text: { Data: `Hello ${passengerName},\n\nYour flight ${flightId} booking is confirmed! Total Paid: $${price}.\n\nThank you for choosing AeroLink!` }
                  }
                }
              }));
              logger.info(`Mock SES email successfully sent to ${emailAddress}`);
            } catch (sesErr) {
              logger.error(`Failed to send mock SES email: ${sesErr.message}`);
            }

            // 2. Send Mock SNS SMS
            try {
              await snsClient.send(new PublishCommand({
                PhoneNumber: phoneNumber,
                Message: `AeroLink: Hi ${passengerName}, booking ${bookingId} for flight ${flightId} is confirmed!`
              }));
              logger.info(`Mock SNS SMS successfully sent to ${phoneNumber}`);
            } catch (snsErr) {
              logger.error(`Failed to send mock SNS SMS: ${snsErr.message}`);
            }

            // 3. Log Notification event to DynamoDB
            const notificationId = `NOTIF-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
            await docClient.send(new PutCommand({
              TableName: TABLE_NAME,
              Item: {
                notificationId,
                bookingId,
                emailSentTo: emailAddress,
                smsSentTo: phoneNumber,
                status: "DELIVERED",
                createdAt: new Date().toISOString()
              }
            }));
            logger.info(`Notification record logged to database: ${notificationId}`);
          }

          // Delete from queue
          await sqsClient.send(new DeleteMessageCommand({
            QueueUrl: QUEUE_URL,
            ReceiptHandle: message.ReceiptHandle
          }));
          logger.info(`Successfully deleted notification message from SQS`);
        }
      }
    } catch (error) {
      logger.error(`Error in Notification SQS Listener loop: ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
};

module.exports = { startListening };
