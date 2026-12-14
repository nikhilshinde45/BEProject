const { ApiError } = require("../utils/ApiError");

/**
 * Role-based authorization middleware factory.
 * Restricts access to users whose role is in the allowed list.
 *
 * Usage: authorizeRoles("ADMIN") or authorizeRoles("ADMIN", "COMPANY")
 *
 * @param  {...string} allowedRoles — One or more role strings (Prisma enum values)
 * @returns {Function} Express middleware
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new ApiError(
        403,
        "You do not have permission to access this resource."
      );
    }

    next();
  };
};

module.exports = { authorizeRoles };
