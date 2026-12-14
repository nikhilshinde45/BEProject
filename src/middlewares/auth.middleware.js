const jwt = require("jsonwebtoken");
const { env } = require("../config/env");
const { prisma } = require("../config/prisma");
const { ApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");

/**
 * Authentication middleware.
 * Extracts JWT from cookie or Authorization header, verifies it,
 * and attaches the current user (from the database) to req.user.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  let token;

  // 1. Try cookie first, then Authorization header
  if (req.cookies && req.cookies[env.COOKIE_NAME]) {
    token = req.cookies[env.COOKIE_NAME];
  } else if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer ")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  // 2. Verify token
  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      throw new ApiError(401, "Token has expired. Please log in again.");
    }
    throw new ApiError(401, "Invalid token. Please log in again.");
  }

  // 3. Fetch user from database — never trust client-supplied role/status
  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isVerified: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true,
    },
  });

  if (!user) {
    throw new ApiError(401, "User no longer exists.");
  }

  if (!user.isActive) {
    throw new ApiError(401, "Account has been deactivated. Contact support.");
  }

  req.user = user;
  next();
});

module.exports = { authenticate };
