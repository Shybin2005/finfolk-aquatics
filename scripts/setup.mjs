import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
if (!existsSync(".env.local")) {
  const prompt = createInterface({ input: stdin, output: stdout });
  const email = (
    process.env.FINFOLK_MANAGER_EMAIL ||
    (await prompt.question("Your manager email: "))
  )
    .trim()
    .toLowerCase();
  prompt.close();
  if (!/^[^\s@=]+@[^\s@=]+\.[^\s@=]+$/.test(email))
    throw Error("Enter a valid email.");
  writeFileSync(
    ".env.local",
    [
      "TURSO_DATABASE_URL=file:.data/finfolk.db",
      "TURSO_AUTH_TOKEN=",
      "FINFOLK_MANAGER_EMAIL=" + email,
      "FINFOLK_MANAGER_SETUP_KEY=" + randomBytes(32).toString("hex"),
      "",
    ].join("\n"),
    { mode: 0o600, flag: "wx" },
  );
  console.log(
    "Manager setup key saved in .env.local. Use it once on the Create account form.",
  );
}
await import("./migrate.mjs");
