const request = require("supertest");
const app = require("../src/app");
const { docClient } = require("../src/config/db");

jest.mock("../src/config/db", () => {
  return {
    docClient: {
      send: jest.fn()
    }
  };
});

describe("Flight Service Endpoints", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /health", () => {
    it("should return UP status", async () => {
      const res = await request(app).get("/health");
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe("UP");
    });
  });

  describe("GET /flights", () => {
    it("should retrieve list of flights", async () => {
      const mockFlights = [{ flightId: "FL-123", flightNumber: "AL-100", origin: "JFK", destination: "LAX", price: 299 }];
      docClient.send.mockResolvedValueOnce({ Items: mockFlights });

      const res = await request(app).get("/flights");
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
    });
  });
});
