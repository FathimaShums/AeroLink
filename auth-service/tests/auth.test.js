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

describe("Auth Service Endpoints", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("GET /health", () => {
    it("should return UP and current timestamp", async () => {
      const res = await request(app).get("/health");
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe("UP");
    });
  });

  describe("POST /auth/register", () => {
    it("should register a user successfully", async () => {
      docClient.send.mockResolvedValueOnce({ Item: null }); // GetCommand (user doesn't exist)
      docClient.send.mockResolvedValueOnce({}); // PutCommand (save user)

      const res = await request(app)
        .post("/auth/register")
        .send({
          username: "john_doe",
          password: "password123",
          role: "passenger"
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.username).toBe("john_doe");
    });

    it("should reject if username already exists", async () => {
      docClient.send.mockResolvedValueOnce({ Item: { username: "john_doe" } }); // GetCommand

      const res = await request(app)
        .post("/auth/register")
        .send({
          username: "john_doe",
          password: "password123",
          role: "passenger"
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe("Username already exists");
    });
  });
});
