const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");
const { SQSClient } = require("@aws-sdk/client-sqs");
const { SESClient } = require("@aws-sdk/client-ses");
const { SNSClient } = require("@aws-sdk/client-sns");
const logger = require("./logger");

const clientConfig = {
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "mock",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "mock"
  }
};

if (process.env.AWS_ENDPOINT) {
  clientConfig.endpoint = process.env.AWS_ENDPOINT;
  logger.info(`DynamoDB/SQS/SES/SNS pointing to custom endpoint: ${clientConfig.endpoint}`);
}

const client = new DynamoDBClient(clientConfig);
const docClient = DynamoDBDocumentClient.from(client, {
  marshallOptions: {
    removeUndefinedValues: true,
    convertClassInstanceToMap: true
  }
});

const sqsClient = new SQSClient(clientConfig);
const sesClient = new SESClient(clientConfig);
const snsClient = new SNSClient(clientConfig);

module.exports = { docClient, client, sqsClient, sesClient, snsClient };
