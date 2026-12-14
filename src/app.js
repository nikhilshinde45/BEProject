const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const { env } = require("./config/env");
const { errorHandler } = require("./middlewares/error.middleware");
const authRoutes = require("./routes/auth.routes");

const app = express();

// --------------- Security Middleware ---------------
app.use(helmet());
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true, // Allow cookies to be sent cross-origin
  })
);

// --------------- Body Parsing ---------------
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());

// --------------- Health Check ---------------
app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "HireFlow API is running",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// --------------- API Routes ---------------
app.use("/api/v1/auth", authRoutes);

// --------------- 404 Handler ---------------
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// --------------- Global Error Handler ---------------
app.use(errorHandler);

module.exports = { app };
