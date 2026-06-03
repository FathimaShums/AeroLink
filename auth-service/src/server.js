require("dotenv").config();
const app = require("./app");
const logger = require("./config/logger");

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  logger.info(`Auth Service listening on port ${PORT}`);
});
