import { seed } from "./seed.mjs";
import { existsSync, mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.TURSO_DATABASE_URL;
if (!url) throw Error("Run npm run setup or set TURSO_DATABASE_URL.");
if (
  process.env.NETLIFY &&
  (!url.startsWith("libsql://") ||
    !process.env.TURSO_AUTH_TOKEN ||
    !process.env.FINFOLK_MANAGER_EMAIL)
)
  throw Error("Set Turso credentials and manager email on Netlify.");
if (url.startsWith("file:")) mkdirSync(".data", { recursive: true });
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
try {
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  await seed(client);
  console.log("Database ready.");
} finally {
  client.close();
}
