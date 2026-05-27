import { defineConfig } from "prisma/config";

// In Docker, DATABASE_URL is injected directly into the environment.
// We do NOT call dotenv here to avoid overwriting it with an empty value.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"]!,
  },
});
