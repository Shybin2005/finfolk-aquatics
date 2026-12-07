import { and, eq, gt } from "drizzle-orm";
import { getDb } from "../../../db";
import { mailTokens, accounts, sessions } from "../../../db/schema";
import { digest, newSalt, passwordHash } from "../../../lib/account-auth";
import { validWrite, json } from "../../../lib/shop-access";
export async function POST(req: Request) {
  if (!validWrite(req)) return json({}, 400);
  const b = await req.json().catch(() => null);
  if (
    typeof b?.token !== "string" ||
    !/^[a-f0-9]{64}$/.test(b.token) ||
    typeof b.password !== "string" ||
    b.password.length < 12 ||
    b.password.length > 128
  )
    return json({}, 400);
  const ok = await getDb().transaction(async (tx) => {
    const [link] = await tx
      .delete(mailTokens)
      .where(
        and(
          eq(mailTokens.token, digest(b.token)),
          gt(mailTokens.expires, Date.now()),
        ),
      )
      .returning();
    if (!link) return false;
    const salt = newSalt();
    await tx
      .update(accounts)
      .set({
        salt,
        hash: passwordHash(b.password, salt),
        verifiedAt: Date.now(),
      })
      .where(eq(accounts.id, link.owner));
    await tx.delete(sessions).where(eq(sessions.account, link.owner));
    await tx.delete(mailTokens).where(eq(mailTokens.owner, link.owner));
    return true;
  });
  return json({ ok }, ok ? 200 : 400);
}
