require("dotenv").config();
const app = require("./app");
const logger = require("./config/logger");

const PORT = process.env.PORT || 3003;

app.listen(PORT, () => {
  logger.info(`Booking Service listening on port ${PORT}`);
});
