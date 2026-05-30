// This project stores secrets in `.env.local` (per setup.md A.3), not `.env`.
// `import "dotenv/config"` only loads `.env`, leaving DATABASE_URL undefined and
// breaking `drizzle-kit migrate`. Load `.env.local` explicitly instead.
import { config } from "dotenv";
config({ path: ".env.local" });

import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
