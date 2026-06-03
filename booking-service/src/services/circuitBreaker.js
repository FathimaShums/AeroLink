const CircuitBreaker = require("opossum");
const axios = require("axios");
const logger = require("../config/logger");

const options = {
  timeout: 5000, // If the service takes longer than 5 seconds, count as failure
  errorThresholdPercentage: 50, // Trip if 50% of requests fail
  resetTimeout: 10000 // Attempt to reset after 10 seconds
};

const makeHttpRequest = async ({ method, url, data, headers }) => {
  const response = await axios({ method, url, data, headers });
  return response.data;
};

const flightBreaker = new CircuitBreaker(makeHttpRequest, options);
const paymentBreaker = new CircuitBreaker(makeHttpRequest, options);

flightBreaker.on("open", () => logger.warn("Flight Service circuit breaker has OPENED!"));
flightBreaker.on("close", () => logger.info("Flight Service circuit breaker has CLOSED."));
flightBreaker.on("halfOpen", () => logger.info("Flight Service circuit breaker is HALF-OPEN."));

paymentBreaker.on("open", () => logger.warn("Payment Service circuit breaker has OPENED!"));
paymentBreaker.on("close", () => logger.info("Payment Service circuit breaker has CLOSED."));
paymentBreaker.on("halfOpen", () => logger.info("Payment Service circuit breaker is HALF-OPEN."));

module.exports = {
  flightBreaker,
  paymentBreaker
};
