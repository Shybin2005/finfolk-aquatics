import { mail, enabled } from "../../../lib/mail";
import { cookies } from "next/headers";
import { eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../../db";
import { accounts, loginLimits, sessions } from "../../../db/schema";
import {
  cookieName,
  digest,
  newSalt,
  openSession,
  passwordHash,
  sameHash,
  sessionSeconds,
} from "../../../lib/account-auth";
import {
  clientIp,
  enrollment,
  managerEmail,
} from "../../../lib/account-platform";
import { json, validWrite } from "../../../lib/shop-access";
const schema = z.object({
  mode: z.enum(["signin", "signup"]),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
  setupKey: z.string().max(256).optional(),
});
async function consume(key: string, maximum: number) {
  const now = Date.now(),
    expires = now + 15 * 60 * 1000;
  const [row] = await getDb()
    .insert(loginLimits)
    .values({ key: digest(key), count: 1, expires })
    .onConflictDoUpdate({
      target: loginLimits.key,
      set: {
        count: sql`case when ${loginLimits.expires} <= ${now} then 1 else ${loginLimits.count}+1 end`,
        expires: sql`case when ${loginLimits.expires} <= ${now} then ${expires} else ${loginLimits.expires} end`,
      },
    })
    .returning({ count: loginLimits.count });
  return row.count <= maximum;
}
export async function POST(req: Request) {
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const body = await req.json().catch(() => null),
    db = getDb();
  const attrs =
    "; Path=/; HttpOnly; SameSite=Lax" +
    (new URL(req.url).protocol === "https:" ? "; Secure" : "");
  if (z.object({ mode: z.literal("signout") }).safeParse(body).success) {
    const token = (await cookies()).get(cookieName)?.value;
    if (token)
      await db.delete(sessions).where(eq(sessions.token, digest(token)));
    const res = json({ next: "/" });
    res.headers.set("Set-Cookie", cookieName + "=; Max-Age=0" + attrs);
    return res;
  }
  if (process.env.NETLIFY && !enabled())
    return json({ error: "Shop email setup is incomplete." }, 503);
  if (body?.mode === "reset") {
    if (!enabled())
      return json(
        { error: "Email recovery needs shop email configuration." },
        503,
      );
    const address = z.string().trim().email().max(254).safeParse(body.email);
    if (!address.success)
      return json({ error: "Enter an email address." }, 400);
    const email = address.data.toLowerCase();
    if (
      (await consume("recovery:" + clientIp(req), 15)) &&
      (await consume("link:" + email, 3))
    ) {
      const [account] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.email, email));
      if (account && !account.blocked)
        await mail(account, "reset").catch(() =>
          console.error("Recovery email failed"),
        );
    }
    return json({
      message:
        "If the account is eligible, check your inbox for a password link.",
    });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return json({ error: "Enter a valid email and password." }, 400);
  const { email, password, mode, setupKey } = parsed.data;
  if (
    !(await consume("ip:" + clientIp(req), 100)) ||
    !(await consume("email:" + email, 20))
  )
    return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  let [user] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.email, email));
  if (mode === "signup") {
    if (password.length < 12)
      return json({ error: "Use a password of at least 12 characters." }, 400);
    if (user)
      return json(
        { error: "This email cannot be registered. Try signing in." },
        409,
      );
    const reserved = email === managerEmail(),
      approval = await enrollment(email, setupKey || "");
    if (reserved && !approval.managerAllowed)
      return json(
        {
          error:
            "Manager setup requires the verified site owner or the configured manager setup key.",
        },
        403,
      );
    const salt = newSalt();
    const created = await db
      .insert(accounts)
      .values({
        email,
        salt,
        hash: passwordHash(password, salt),
        id: approval.id,
        role: reserved ? "manager" : "customer",
        created: Date.now(),
      })
      .onConflictDoNothing()
      .returning();
    if (!created.length)
      return json(
        { error: "Account already registered. Please sign in." },
        409,
      );
    user = created[0];
  } else {
    const computed = passwordHash(password, user?.salt || "0".repeat(32));
    if (!user || user.blocked || !sameHash(computed, user.hash))
      return json({ error: "Email or password is incorrect." }, 401);
  }
  if (enabled() && !user.verifiedAt) {
    if (!(await consume("link:" + email, 3)))
      return json(
        { error: "Check your inbox, or try again in 15 minutes." },
        429,
      );
    try {
      await mail(user, "verify");
    } catch {
      return json({ error: "Email unavailable. Sign in again to retry." }, 503);
    }
    return json({
      message: "Check your inbox to verify your email and set your password.",
    });
  }
  if (Math.random() < 0.05) {
    await db.delete(sessions).where(lt(sessions.expires, Date.now()));
    await db.delete(loginLimits).where(lt(loginLimits.expires, Date.now()));
  }
  const token = await openSession(user.id),
    res = json({
      next:
        user.role === "manager" && user.email === managerEmail()
          ? "/manager"
          : "/shop",
    });
  res.headers.set(
    "Set-Cookie",
    cookieName + "=" + token + "; Max-Age=" + sessionSeconds + attrs,
  );
  return res;
}
