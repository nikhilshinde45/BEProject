const { describe, it, expect, beforeAll, afterAll, beforeEach } = require("vitest");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

// Set test environment variables BEFORE importing app
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://test:test@localhost:5432/hireflow_test?schema=public";
process.env.JWT_SECRET = "test-secret-key-that-is-long-enough-for-validation";
process.env.JWT_EXPIRES_IN = "1h";
process.env.PORT = "0"; // Use random port
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.BCRYPT_SALT_ROUNDS = "4"; // Faster hashing for tests
process.env.COOKIE_NAME = "hireflow_token";
process.env.COOKIE_MAX_AGE = "86400000";

const { app } = require("../src/app");
const { prisma } = require("../src/config/prisma");
const { env } = require("../src/config/env");

/**
 * Clean the users table before each test to ensure isolation.
 */
const cleanDatabase = async () => {
  await prisma.user.deleteMany({});
};

/**
 * Helper to create a user directly in the database for test setup.
 */
const createTestUser = async (overrides = {}) => {
  const defaults = {
    name: "Test User",
    email: "test@example.com",
    passwordHash: await bcrypt.hash("TestPassword123", 4),
    role: "CANDIDATE",
    isVerified: false,
    isActive: true,
  };
  return prisma.user.create({ data: { ...defaults, ...overrides } });
};

/**
 * Helper to generate a valid JWT for a user.
 */
const generateTestToken = (userId, role = "CANDIDATE") => {
  return jwt.sign({ userId, role }, env.JWT_SECRET, {
    expiresIn: "1h",
    algorithm: "HS256",
  });
};

// =====================================================
// TEST SUITE
// =====================================================
describe("HireFlow Auth Module", () => {
  beforeAll(async () => {
    // Ensure Prisma is connected
    await prisma.$connect();
  });

  afterAll(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  // ----- SIGNUP TESTS -----
  describe("POST /api/v1/auth/signup", () => {
    beforeEach(async () => {
      await cleanDatabase();
    });

    it("should register a candidate successfully", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Alice",
          email: "alice@example.com",
          password: "StrongPassword123",
          role: "candidate",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.user.email).toBe("alice@example.com");
      expect(res.body.data.user.role).toBe("candidate");
      expect(res.body.data.token).toBeDefined();
      // Must NOT contain passwordHash
      expect(res.body.data.user.passwordHash).toBeUndefined();
      // Cookie should be set
      const cookies = res.headers["set-cookie"];
      expect(cookies).toBeDefined();
    });

    it("should register an interviewer successfully", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Bob",
          email: "bob@example.com",
          password: "StrongPassword123",
          role: "interviewer",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe("interviewer");
    });

    it("should register a company successfully", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Acme Corp",
          email: "acme@example.com",
          password: "StrongPassword123",
          role: "company",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe("company");
    });

    it("should reject admin role in public signup", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Evil Admin",
          email: "admin@example.com",
          password: "StrongPassword123",
          role: "admin",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("should reject an invalid role", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Nobody",
          email: "nobody@example.com",
          password: "StrongPassword123",
          role: "superuser",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("should reject invalid email format", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Bad Email",
          email: "not-an-email",
          password: "StrongPassword123",
          role: "candidate",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("should reject short password", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Weak",
          email: "weak@example.com",
          password: "short",
          role: "candidate",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("should reject missing fields", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("should reject duplicate email (409)", async () => {
      // First signup
      await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "First",
          email: "dupe@example.com",
          password: "StrongPassword123",
          role: "candidate",
        });

      // Second signup with same email
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Second",
          email: "dupe@example.com",
          password: "AnotherPassword123",
          role: "interviewer",
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it("should normalize email to lowercase", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Upper",
          email: "  UPPER@EXAMPLE.COM  ",
          password: "StrongPassword123",
          role: "candidate",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.email).toBe("upper@example.com");
    });

    it("should hash the password (not store plaintext)", async () => {
      await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "HashCheck",
          email: "hash@example.com",
          password: "StrongPassword123",
          role: "candidate",
        });

      const dbUser = await prisma.user.findUnique({
        where: { email: "hash@example.com" },
      });

      expect(dbUser.passwordHash).toBeDefined();
      expect(dbUser.passwordHash).not.toBe("StrongPassword123");
      const isMatch = await bcrypt.compare("StrongPassword123", dbUser.passwordHash);
      expect(isMatch).toBe(true);
    });

    it("should set isVerified to false on signup", async () => {
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Unverified",
          email: "unverified@example.com",
          password: "StrongPassword123",
          role: "candidate",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.isVerified).toBe(false);
    });
  });

  // ----- LOGIN TESTS -----
  describe("POST /api/v1/auth/login", () => {
    beforeEach(async () => {
      await cleanDatabase();
      await createTestUser({
        email: "login@example.com",
        passwordHash: await bcrypt.hash("CorrectPassword123", 4),
      });
    });

    it("should login with correct credentials", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "login@example.com",
          password: "CorrectPassword123",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.user.email).toBe("login@example.com");
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it("should return generic error for wrong email", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "nonexistent@example.com",
          password: "CorrectPassword123",
        });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Invalid email or password.");
    });

    it("should return generic error for wrong password", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "login@example.com",
          password: "WrongPassword999",
        });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Invalid email or password.");
    });

    it("should reject login for deactivated account", async () => {
      await createTestUser({
        email: "inactive@example.com",
        passwordHash: await bcrypt.hash("Password123", 4),
        isActive: false,
      });

      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "inactive@example.com",
          password: "Password123",
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("should update lastLoginAt on successful login", async () => {
      await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "login@example.com",
          password: "CorrectPassword123",
        });

      const dbUser = await prisma.user.findUnique({
        where: { email: "login@example.com" },
      });
      expect(dbUser.lastLoginAt).not.toBeNull();
    });

    it("should set auth cookie on login", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "login@example.com",
          password: "CorrectPassword123",
        });

      const cookies = res.headers["set-cookie"];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain("hireflow_token");
    });
  });

  // ----- GET ME TESTS -----
  describe("GET /api/v1/auth/me", () => {
    let testUser;
    let validToken;

    beforeEach(async () => {
      await cleanDatabase();
      testUser = await createTestUser();
      validToken = generateTestToken(testUser.id, testUser.role);
    });

    it("should return current user with valid token", async () => {
      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.id).toBe(testUser.id);
      expect(res.body.data.user.email).toBe(testUser.email);
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it("should reject request without token (401)", async () => {
      const res = await request(app)
        .get("/api/v1/auth/me");

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("should reject malformed token (401)", async () => {
      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", "Bearer invalid.token.here");

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("should reject expired token (401)", async () => {
      const expiredToken = jwt.sign(
        { userId: testUser.id, role: testUser.role },
        env.JWT_SECRET,
        { expiresIn: "0s", algorithm: "HS256" }
      );

      // Wait a moment for it to be expired
      await new Promise((r) => setTimeout(r, 100));

      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("should reject token for deleted user (401)", async () => {
      const token = generateTestToken(testUser.id);
      await prisma.user.delete({ where: { id: testUser.id } });

      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(401);
    });

    it("should reject token for deactivated user (401)", async () => {
      await prisma.user.update({
        where: { id: testUser.id },
        data: { isActive: false },
      });

      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${validToken}`);

      expect(res.status).toBe(401);
    });
  });

  // ----- LOGOUT TESTS -----
  describe("POST /api/v1/auth/logout", () => {
    let testUser;
    let validToken;

    beforeEach(async () => {
      await cleanDatabase();
      testUser = await createTestUser();
      validToken = generateTestToken(testUser.id, testUser.role);
    });

    it("should logout and clear cookie", async () => {
      const res = await request(app)
        .post("/api/v1/auth/logout")
        .set("Authorization", `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe("Logout successful");

      // Cookie should be cleared (maxAge=0)
      const cookies = res.headers["set-cookie"];
      expect(cookies).toBeDefined();
    });

    it("should reject logout without token (401)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/logout");

      expect(res.status).toBe(401);
    });
  });

  // ----- ROLE AUTHORIZATION TESTS -----
  describe("Role Authorization Middleware", () => {
    let adminUser;
    let candidateUser;

    beforeEach(async () => {
      await cleanDatabase();
      adminUser = await createTestUser({
        email: "admin@example.com",
        role: "ADMIN",
      });
      candidateUser = await createTestUser({
        email: "candidate@example.com",
        role: "CANDIDATE",
      });
    });

    it("should allow access when role matches", async () => {
      // The /me endpoint is accessible to all authenticated users
      const token = generateTestToken(candidateUser.id, "CANDIDATE");

      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
    });

    it("authorizeRoles function should work correctly", () => {
      const { authorizeRoles } = require("../src/middlewares/authorize.middleware");

      // Mock request with CANDIDATE role
      const mockReq = { user: { role: "CANDIDATE" } };
      const mockRes = {};
      const mockNext = vi.fn();

      // Should pass for matching role
      authorizeRoles("CANDIDATE")(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalled();
    });

    it("authorizeRoles should reject non-matching role", () => {
      const { authorizeRoles } = require("../src/middlewares/authorize.middleware");

      const mockReq = { user: { role: "CANDIDATE" } };
      const mockRes = {};
      const mockNext = vi.fn();

      // Should throw for non-matching role
      expect(() => {
        authorizeRoles("ADMIN")(mockReq, mockRes, mockNext);
      }).toThrow();
    });
  });

  // ----- RATE LIMITING TESTS -----
  describe("Rate Limiting", () => {
    beforeEach(async () => {
      await cleanDatabase();
    });

    it("should enforce rate limits on login endpoint", async () => {
      // Send many rapid requests (more than the limit)
      const promises = [];
      for (let i = 0; i < 25; i++) {
        promises.push(
          request(app)
            .post("/api/v1/auth/login")
            .send({
              email: `user${i}@example.com`,
              password: "password",
            })
        );
      }

      const responses = await Promise.all(promises);
      const rateLimited = responses.some((r) => r.status === 429);
      // Rate limiter should have kicked in
      expect(rateLimited).toBe(true);
    });
  });

  // ----- HEALTH CHECK -----
  describe("GET /api/v1/health", () => {
    it("should return healthy status", async () => {
      const res = await request(app).get("/api/v1/health");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe("HireFlow API is running");
    });
  });

  // ----- 404 HANDLER -----
  describe("404 Handler", () => {
    it("should return 404 for unknown routes", async () => {
      const res = await request(app).get("/api/v1/nonexistent");

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
