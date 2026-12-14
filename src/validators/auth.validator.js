const { z } = require("zod");

/**
 * Public roles allowed during registration.
 * ADMIN is deliberately excluded — it can never be selected via public signup.
 */
const PUBLIC_ROLES = ["company", "interviewer", "candidate"];

/**
 * Role mapping: API value → Prisma enum value
 */
const ROLE_MAP = {
  company: "COMPANY",
  interviewer: "INTERVIEWER",
  candidate: "CANDIDATE",
};

const signupSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .string({ required_error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Invalid email format")
    .max(320, "Email must be at most 320 characters"),
  password: z
    .string({ required_error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
  role: z.enum(PUBLIC_ROLES, {
    errorMap: () => ({
      message: `Role must be one of: ${PUBLIC_ROLES.join(", ")}`,
    }),
  }),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Invalid email format"),
  password: z
    .string({ required_error: "Password is required" })
    .min(1, "Password is required"),
});

module.exports = {
  signupSchema,
  loginSchema,
  PUBLIC_ROLES,
  ROLE_MAP,
};
