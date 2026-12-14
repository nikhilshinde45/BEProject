const { ApiError } = require("../utils/ApiError");
const { env } = require("../config/env");

/**
 * Global error-handling middleware.
 * Catches all errors thrown or forwarded via next(err) and returns
 * a consistent JSON error response.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";
  let errors = err.errors || [];

  // Prisma unique constraint violation (e.g. duplicate email)
  if (err.code === "P2002") {
    statusCode = 409;
    const field = err.meta?.target?.[0] || "field";
    message = `A record with this ${field} already exists.`;
    errors = [];
  }

  // Prisma record not found
  if (err.code === "P2025") {
    statusCode = 404;
    message = "Requested resource not found.";
    errors = [];
  }

  // Log errors in development (never log sensitive data in production)
  if (env.NODE_ENV === "development") {
    console.error(`[ERROR] ${statusCode} — ${message}`);
    if (err.stack) {
      console.error(err.stack);
    }
  }

  const response = {
    success: false,
    message,
  };

  if (errors.length > 0) {
    response.errors = errors;
  }

  // Never send stack traces in production
  if (env.NODE_ENV === "development" && statusCode === 500) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = { errorHandler };
