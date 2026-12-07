import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { getDb } from "../db";
import { accounts, sessions } from "../db/schema";
import { managerEmail } from "./account-platform";
export const cookieName = "finfolk_session";
export const sessionSeconds = 7 * 24 * 60 * 60;
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const newSalt = () => randomBytes(16).toString("hex");
export function passwordHash(password: string, salt: string) {
  return scryptSync(password, Buffer.from(salt, "hex"), 32, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  }).toString("hex");
}
export function sameHash(a: string, b: string) {
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
export async function openSession(account: string) {
  const token = randomBytes(32).toString("hex");
  await getDb()
    .insert(sessions)
    .values({
      token: digest(token),
      account,
      expires: Date.now() + sessionSeconds * 1000,
    });
  return token;
}
export async function getUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [row] = await getDb()
    .select({ userId: accounts.id, email: accounts.email, role: accounts.role })
    .from(sessions)
    .innerJoin(accounts, eq(accounts.id, sessions.account))
    .where(
      and(
        eq(sessions.token, digest(token)),
        gt(sessions.expires, Date.now()),
        eq(accounts.blocked, 0),
      ),
    );
  return row ? { ...row, displayName: row.email } : null;
}
export type User = NonNullable<Awaited<ReturnType<typeof getUser>>>;
export function isManager(user: User | null) {
  return !!user && user.role === "manager" && user.email === managerEmail();
}
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/");
  return user;
}
