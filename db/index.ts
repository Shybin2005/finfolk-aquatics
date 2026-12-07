import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
function connect() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url)
    throw Error(
      "Database URL missing. Run npm run setup locally or configure Turso on Netlify.",
    );
  if (process.env.NETLIFY && !url.startsWith("libsql://"))
    throw Error("Configure a persistent Turso database on Netlify.");
  return drizzle(
    createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN }),
    { schema },
  );
}
let connection: ReturnType<typeof connect> | undefined;
export function getDb() {
  return (connection ??= connect());
}
