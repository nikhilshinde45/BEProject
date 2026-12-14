/**
 * Custom API error class with HTTP status code support.
 * Extends the built-in Error to carry status codes through the error pipeline.
 */
class ApiError extends Error {
  /**
   * @param {number} statusCode — HTTP status code
   * @param {string} message — Error message
   * @param {Array} errors — Optional array of detailed errors (e.g. validation)
   * @param {string} stack — Optional custom stack trace
   */
  constructor(statusCode, message = "Something went wrong", errors = [], stack = "") {
    super(message);
    this.statusCode = statusCode;
    this.success = false;
    this.errors = errors;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

module.exports = { ApiError };
