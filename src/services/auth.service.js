const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { prisma } = require("../config/prisma");
const { env } = require("../config/env");
const { ApiError } = require("../utils/ApiError");
const { ROLE_MAP } = require("../validators/auth.validator");

/**
 * Fields to select when returning user data.
 * Never includes passwordHash.
 */
const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isVerified: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
};

/**
 * Map Prisma role enum back to lowercase API value for responses.
 */
const ROLE_REVERSE_MAP = {
  COMPANY: "company",
  INTERVIEWER: "interviewer",
  CANDIDATE: "candidate",
  ADMIN: "admin",
};

/**
 * Sanitize user object for API responses.
 * Converts role to lowercase API format.
 */
const sanitizeUser = (user) => {
  return {
    ...user,
    role: ROLE_REVERSE_MAP[user.role] || user.role,
  };
};

/**
 * Generate a signed JWT for the given user.
 */
const generateToken = (user) => {
  return jwt.sign(
    { userId: user.id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN, algorithm: "HS256" }
  );
};

/**
 * Register a new user.
 *
 * @param {object} params
 * @param {string} params.name
 * @param {string} params.email — already normalized by Zod
 * @param {string} params.password — plaintext, will be hashed
 * @param {string} params.role — lowercase API role
 * @returns {Promise<{user: object, token: string}>}
 */
const signup = async ({ name, email, password, role }) => {
  // Map API role to Prisma enum
  const prismaRole = ROLE_MAP[role];
  if (!prismaRole) {
    throw new ApiError(400, `Invalid role: ${role}`);
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  // Create user — Prisma will throw P2002 on duplicate email
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: prismaRole,
      isVerified: false, // Email verification not implemented in this module
      isActive: true,
    },
    select: USER_SELECT,
  });

  const token = generateToken(user);

  return { user: sanitizeUser(user), token };
};

/**
 * Authenticate a user with email and password.
 *
 * @param {object} params
 * @param {string} params.email — already normalized by Zod
 * @param {string} params.password — plaintext
 * @returns {Promise<{user: object, token: string}>}
 */
const login = async ({ email, password }) => {
  // Fetch user including passwordHash for verification
  const user = await prisma.user.findUnique({
    where: { email },
  });

  // Generic error to avoid revealing which field is wrong
  if (!user) {
    throw new ApiError(401, "Invalid email or password.");
  }

  if (!user.isActive) {
    throw new ApiError(401, "Account has been deactivated. Contact support.");
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password.");
  }

  // Update lastLoginAt
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = generateToken(user);

  // Return sanitized user (without passwordHash)
  const { passwordHash, ...safeUser } = user;
  return { user: sanitizeUser(safeUser), token };
};

/**
 * Get the current authenticated user's profile.
 *
 * @param {string} userId
 * @returns {Promise<object>}
 */
const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_SELECT,
  });

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  return sanitizeUser(user);
};

module.exports = {
  signup,
  login,
  getCurrentUser,
  generateToken,
  sanitizeUser,
  USER_SELECT,
};
