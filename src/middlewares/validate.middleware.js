const { ApiError } = require("../utils/ApiError");

/**
 * Validate middleware factory.
 * Takes a Zod schema and returns Express middleware that validates req.body.
 *
 * @param {import("zod").ZodSchema} schema — Zod schema to validate against
 * @returns {Function} Express middleware
 */
const validate = (schema) => {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));

      throw new ApiError(400, "Validation failed", errors);
    }

    // Replace req.body with parsed (sanitized/transformed) data
    req.body = result.data;
    next();
  };
};

module.exports = { validate };
