import { z } from "zod";
import { eq, and, ne } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  accounts,
  sessions,
  expenses,
  coupons,
  settings,
} from "../../../../db/schema";
import { authorize, json, validWrite } from "../../../../lib/shop-access";
const label = z.string().trim().min(1).max(2000);
const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("shop"),
    pins: z.string().max(5000),
    contact: z.string().max(200),
    privacy: label,
    terms: label,
    delivery: label,
    guarantee: label,
  }),
  z.object({
    action: z.literal("coupon"),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{2,30}$/),
    percent: z.number().int().min(1).max(99),
    until: z.string().date(),
  }),
  z.object({
    action: z.literal("expense"),
    label: label.max(100),
    paise: z.number().int().positive().max(10000000000),
    date: z.string().date(),
  }),
  z.object({ action: z.literal("removeExpense"), id: z.string().uuid() }),
  z.object({ action: z.literal("removeCoupon"), code: label }),
  z.object({ action: z.literal("block"), id: label, blocked: z.boolean() }),
]);
export async function POST(req: Request) {
  const auth = await authorize(true);
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const parsed = command.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return json({ error: "Check all required fields." }, 400);
  const b = parsed.data,
    db = getDb();
  switch (b.action) {
    case "shop": {
      const { action, ...config } = b;
      if (
        config.pins.trim() &&
        config.pins
          .trim()
          .split(/[,\s]+/)
          .some((pin) => !/^[1-9]\d{5}$/.test(pin))
      )
        return json(
          { error: "Enter six-digit PIN codes separated by commas." },
          400,
        );
      const value = JSON.stringify(config);
      await db
        .insert(settings)
        .values({ key: "store", value })
        .onConflictDoUpdate({ target: settings.key, set: { value } });
      break;
    }
    case "coupon":
      await db
        .insert(coupons)
        .values({ code: b.code, percent: b.percent, until: b.until })
        .onConflictDoUpdate({
          target: coupons.code,
          set: { percent: b.percent, until: b.until },
        });
      break;
    case "removeCoupon":
      await db.delete(coupons).where(eq(coupons.code, b.code));
      break;
    case "expense":
      await db
        .insert(expenses)
        .values({
          id: crypto.randomUUID(),
          date: b.date,
          paise: b.paise,
          label: b.label,
        });
      break;
    case "removeExpense":
      await db.delete(expenses).where(eq(expenses.id, b.id));
      break;
    case "block":
      await db.transaction(async (tx) => {
        const changed = await tx
          .update(accounts)
          .set({ blocked: Number(b.blocked) })
          .where(and(eq(accounts.id, b.id), ne(accounts.role, "manager")))
          .returning({ id: accounts.id });
        if (changed.length && b.blocked)
          await tx.delete(sessions).where(eq(sessions.account, b.id));
      });
      break;
  }
  return json({ ok: true });
}
