import { createClient } from "@libsql/client";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { existsSync, mkdirSync, chmodSync } from "node:fs";
import { createHash } from "node:crypto";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.TURSO_DATABASE_URL || "";
const daily = process.argv.includes("--daily");
if (!url.startsWith("file:")) {
  if (!daily)
    throw Error("Use your database provider backup for a remote database.");
} else if (existsSync(url.slice(5))) {
  const dir = join(
    homedir(),
    "Finfolk-Backups",
    createHash("sha256")
      .update(resolve(url.slice(5)))
      .digest("hex")
      .slice(0, 10),
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const iso = new Date().toISOString().replaceAll(":", "-");
  const dest = join(dir, (daily ? iso.slice(0, 10) : iso) + ".db");
  if (!existsSync(dest)) {
    const db = createClient({ url });
    try {
      await db.execute({ sql: "VACUUM INTO ?", args: [dest] });
      chmodSync(dest, 0o600);
      console.log("Database backup saved at", dest);
    } finally {
      db.close();
    }
  }
} else if (!daily) throw Error("Database not found.");
