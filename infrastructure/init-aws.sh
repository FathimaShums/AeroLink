#!/bin/bash
echo "########### Initializing LocalStack AWS Resources ###########"

# Configure AWS CLI to point to localstack
export AWS_DEFAULT_REGION=us-east-1
export AWS_ACCESS_KEY_ID=mock
export AWS_SECRET_ACCESS_KEY=mock
export AWS_ENDPOINT_URL=http://localhost:4566

# Helper function to create DynamoDB tables
create_ddb_table() {
  local table_name=$1
  local hash_key=$2
  local type=$3 # S, N, etc.
  
  echo "Creating DynamoDB table: ${table_name}"
  aws --endpoint-url=${AWS_ENDPOINT_URL} dynamodb create-table \
    --table-name ${table_name} \
    --attribute-definitions AttributeName=${hash_key},AttributeType=${type} \
    --key-schema AttributeName=${hash_key},KeyType=HASH \
    --billing-mode PAY_PER_REQUEST || true
}

# 1. Create DynamoDB Tables
create_ddb_table "aerolink-users" "username" "S"
create_ddb_table "aerolink-flights" "flightId" "S"
create_ddb_table "aerolink-bookings" "bookingId" "S"
create_ddb_table "aerolink-payments" "transactionId" "S"
create_ddb_table "aerolink-checkins" "bookingId" "S"
create_ddb_table "aerolink-baggage" "baggageId" "S"
create_ddb_table "aerolink-notifications" "notificationId" "S"

# Create a Global Secondary Index on aerolink-baggage for bookingId
echo "Updating aerolink-baggage with bookingId GSI"
aws --endpoint-url=${AWS_ENDPOINT_URL} dynamodb update-table \
  --table-name aerolink-baggage \
  --attribute-definitions AttributeName=bookingId,AttributeType=S \
  --global-secondary-index-updates \
    "[{\"Create\": {\"IndexName\": \"bookingId-index\", \"KeySchema\": [{\"AttributeName\": \"bookingId\", \"KeyType\": \"HASH\"}], \"Projection\": {\"ProjectionType\": \"ALL\"}}}]" || true

# 2. Create SNS Topic
echo "Creating SNS Topic: booking-confirmed"
aws --endpoint-url=${AWS_ENDPOINT_URL} sns create-topic --name booking-confirmed || true

# 3. Create SQS Queues
create_sqs_queue() {
  local queue_name=$1
  echo "Creating SQS Queue: ${queue_name}"
  aws --endpoint-url=${AWS_ENDPOINT_URL} sqs create-queue --queue-name ${queue_name} || true
}

create_sqs_queue "checkin-queue"
create_sqs_queue "baggage-queue"
create_sqs_queue "notification-queue"

# 4. Subscribe SQS Queues to SNS Topic
# Note: In LocalStack / AWS, standard ARN format: arn:aws:sns:us-east-1:000000000000:booking-confirmed
SNS_ARN="arn:aws:sns:us-east-1:000000000000:booking-confirmed"

subscribe_queue_to_sns() {
  local queue_name=$1
  local queue_arn="arn:aws:sqs:us-east-1:000000000000:${queue_name}"
  
  echo "Subscribing ${queue_name} to SNS Topic: ${SNS_ARN}"
  aws --endpoint-url=${AWS_ENDPOINT_URL} sns subscribe \
    --topic-arn ${SNS_ARN} \
    --protocol sqs \
    --notification-endpoint ${queue_arn} || true
}

subscribe_queue_to_sns "checkin-queue"
subscribe_queue_to_sns "baggage-queue"
subscribe_queue_to_sns "notification-queue"

echo "########### LocalStack AWS Resources Initialized ###########"
