const request = require("supertest");
const app = require("../src/app");
const { docClient } = require("../src/config/db");

jest.mock("../src/config/db", () => {
  return {
    docClient: {
      send: jest.fn()
    },
    snsClient: {
      send: jest.fn().mockResolvedValue({})
    }
  };
});

jest.mock("../src/services/circuitBreaker", () => {
  return {
    flightBreaker: {
      fire: jest.fn().mockResolvedValue({ success: true, data: { price: 150 } })
    },
    paymentBreaker: {
      fire: jest.fn().mockResolvedValue({ success: true, data: { transactionId: "TX-111" } })
    }
  };
});

describe("Booking Service Endpoints", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /health", () => {
    it("should return UP", async () => {
      const res = await request(app).get("/health");
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe("UP");
    });
  });
});
