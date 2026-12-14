const { PrismaClient } = require("@prisma/client");
const { env } = require("./env");

/** @type {PrismaClient} */
let prisma;

if (env.NODE_ENV === "production") {
  prisma = new PrismaClient();
} else {
  // Prevent multiple Prisma Client instances during hot-reload in development
  if (!globalThis.__prisma) {
    globalThis.__prisma = new PrismaClient();
  }
  prisma = globalThis.__prisma;
}

module.exports = { prisma };
