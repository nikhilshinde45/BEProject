const { z } = require("zod");
require("dotenv").config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_EXPIRES_IN: z.string().default("1d"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(5000),
  FRONTEND_URL: z.string().default("http://localhost:5173"),
  BCRYPT_SALT_ROUNDS: z.coerce.number().min(4).max(20).default(12),
  COOKIE_NAME: z.string().default("hireflow_token"),
  COOKIE_MAX_AGE: z.coerce.number().default(86400000), // 24 hours
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Environment validation failed:");
  console.error(parsed.error.format());
  process.exit(1);
}

const env = Object.freeze(parsed.data);

module.exports = { env };
