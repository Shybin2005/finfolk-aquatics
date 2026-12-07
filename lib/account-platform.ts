import { createHash, timingSafeEqual } from "node:crypto";
export function managerEmail() {
  return (process.env.FINFOLK_MANAGER_EMAIL || "").trim().toLowerCase();
}
export async function enrollment(email: string, key: string) {
  const secret = process.env.FINFOLK_MANAGER_SETUP_KEY;
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return {
    id: crypto.randomUUID(),
    managerAllowed:
      email === managerEmail() &&
      !!secret &&
      secret.length >= 32 &&
      timingSafeEqual(hash(secret), hash(key)),
  };
}
export function clientIp(req: Request) {
  return process.env.NETLIFY
    ? req.headers.get("x-nf-client-connection-ip") || "unknown"
    : "local";
}
