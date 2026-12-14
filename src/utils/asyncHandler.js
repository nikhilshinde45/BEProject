/**
 * Wraps an async Express route handler so that any rejected promise
 * is automatically forwarded to the Express error handler via next().
 *
 * @param {Function} fn — Async route handler (req, res, next) => Promise
 * @returns {Function} Express middleware
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = { asyncHandler };
