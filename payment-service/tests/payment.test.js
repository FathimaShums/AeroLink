const request = require("supertest");
const app = require("../src/app");
const { encrypt, decrypt } = require("../src/utils/crypto");

jest.mock("../src/config/db", () => {
  return {
    docClient: {
      send: jest.fn()
    }
  };
});

describe("Payment Service Utils & Endpoints", () => {
  describe("Crypto Utility", () => {
    it("should encrypt and decrypt correctly", () => {
      const secret = "CREDIT_CARD";
      const encrypted = encrypt(secret);
      expect(encrypted).toBeDefined();
      
      const decrypted = decrypt(encrypted);
      expect(decrypted).toBe(secret);
    });
  });

  describe("GET /health", () => {
    it("should return healthy status", async () => {
      const res = await request(app).get("/health");
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe("UP");
    });
  });
});
