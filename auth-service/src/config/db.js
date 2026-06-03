const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");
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
  logger.info(`DynamoDB pointing to custom endpoint: ${clientConfig.endpoint}`);
}

const client = new DynamoDBClient(clientConfig);
const docClient = DynamoDBDocumentClient.from(client, {
  marshallOptions: {
    removeUndefinedValues: true,
    convertClassInstanceToMap: true
  }
});

module.exports = { docClient, client };
