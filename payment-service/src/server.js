require("dotenv").config();
const app = require("./app");
const logger = require("./config/logger");

const PORT = process.env.PORT || 3004;

app.listen(PORT, () => {
  logger.info(`Payment Service listening on port ${PORT}`);
});
