const { asyncHandler } = require("../utils/asyncHandler");
const { ApiResponse } = require("../utils/ApiResponse");
const { env } = require("../config/env");
const authService = require("../services/auth.service");

/**
 * Cookie options for the auth token.
 */
const getCookieOptions = () => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "strict" : "lax",
  maxAge: env.COOKIE_MAX_AGE,
  path: "/",
});

/**
 * POST /api/v1/auth/signup
 * Register a new user.
 */
const signup = asyncHandler(async (req, res) => {
  const { user, token } = await authService.signup(req.body);

  // Set auth cookie
  res.cookie(env.COOKIE_NAME, token, getCookieOptions());

  res.status(201).json(new ApiResponse(201, "Signup successful", { user, token }));
});

/**
 * POST /api/v1/auth/login
 * Authenticate an existing user.
 */
const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);

  // Set auth cookie
  res.cookie(env.COOKIE_NAME, token, getCookieOptions());

  res.status(200).json(new ApiResponse(200, "Login successful", { user, token }));
});

/**
 * GET /api/v1/auth/me
 * Get the currently authenticated user's profile.
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);

  res.status(200).json(new ApiResponse(200, "User profile retrieved", { user }));
});

/**
 * POST /api/v1/auth/logout
 * Clear authentication cookie and return success.
 *
 * Authentication strategy note:
 * - Cookie: The httpOnly cookie is cleared with matching options.
 * - Bearer token: The token is also sent in the response body during login.
 *   Client-side code should discard it. Since JWTs are stateless, the token
 *   remains technically valid until it expires. Server-side token revocation
 *   (e.g. a blocklist) is not implemented in this module for simplicity.
 */
const logout = asyncHandler(async (_req, res) => {
  res.cookie(env.COOKIE_NAME, "", {
    ...getCookieOptions(),
    maxAge: 0,
  });

  res.status(200).json(new ApiResponse(200, "Logout successful"));
});

module.exports = {
  signup,
  login,
  getMe,
  logout,
};
