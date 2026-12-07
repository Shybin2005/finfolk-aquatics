import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "../../../db";
import { orders, products, coupons } from "../../../db/schema";
import { getConfig } from "../../../lib/store";
import { indiaDate, priceOrder, serviceable } from "../../../lib/config";
import { authorize, json, validWrite } from "../../../lib/shop-access";
import { notify } from "../../../lib/notify";
const schema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  address: z.string().trim().min(8).max(600),
  phone: z.string().regex(/^\d{10}$/),
  pin: z.string().regex(/^[1-9]\d{5}$/),
  whatsapp: z.boolean().default(false),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        qty: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(100),
  paymentMethod: z.enum(["cod", "upi", "razorpay"]),
  coupon: z.string().trim().toUpperCase().max(30).default(""),
  quote: z.boolean().default(false),
  expected: z.number().int().optional(),
});
class Conflict extends Error {}
export async function POST(req: Request) {
  const auth = await authorize();
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return json(
      { error: "Complete the delivery details, PIN and mobile number." },
      400,
    );
  const b = parsed.data,
    db = getDb(),
    config = await getConfig();
  if (!serviceable(config, b.pin))
    return json({ error: "Delivery is unavailable for this PIN code." }, 400);
  if (
    b.paymentMethod === "razorpay" &&
    !(
      process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.RAZORPAY_WEBHOOK_SECRET
    )
  )
    return json({ error: "Gateway unavailable." }, 400);
  try {
    const result = await db.transaction(async (tx) => {
      const [old] = await tx.select().from(orders).where(eq(orders.id, b.id));
      if (old) {
        if (old.customerId !== auth.user.userId || old.cancelledAt)
          throw new Conflict("Start a new checkout.");
        return { order: old, fresh: false };
      }
      let percent = 0;
      if (b.coupon) {
        const [code] = await tx
          .select()
          .from(coupons)
          .where(eq(coupons.code, b.coupon));
        if (!code || code.until < indiaDate())
          throw new Conflict("Coupon is invalid or expired.");
        percent = code.percent;
      }
      const items: {
        id: string;
        name: string;
        unit: string;
        qty: number;
        price: number;
      }[] = [];
      let subtotal = 0;
      for (const row of b.items) {
        const [p] = await tx
          .select()
          .from(products)
          .where(eq(products.id, row.id));
        if (
          !p ||
          p.removed ||
          items.some((i) => i.id === p.id) ||
          p.stock < row.qty
        )
          throw new Conflict(
            "Stock changed. Refresh your bag and check quantities.",
          );
        items.push({
          id: p.id,
          name: p.name,
          unit: p.unit,
          qty: row.qty,
          price: p.price,
        });
        subtotal += p.price * row.qty;
      }
      const bill = priceOrder(subtotal, percent);
      if (b.quote) return { bill };
      if (b.expected !== bill.total)
        throw new Conflict(
          "The total changed. Refresh checkout to review the amount.",
        );
      for (const i of items) {
        const updated = await tx
          .update(products)
          .set({
            stock: sql`${products.stock}-${i.qty}`,
            version: sql`${products.version}+1`,
          })
          .where(
            and(
              eq(products.id, i.id),
              gte(products.stock, i.qty),
              eq(products.removed, 0),
            ),
          )
          .returning({ id: products.id });
        if (!updated.length) throw new Conflict("Insufficient stock.");
      }
      const [order] = await tx
        .insert(orders)
        .values({
          id: b.id,
          customerId: auth.user.userId,
          name: b.name,
          phone: b.phone,
          address: b.address + " · " + b.pin,
          items: JSON.stringify(items),
          ...bill,
          created: Date.now(),
          paymentMethod: b.paymentMethod,
          stockHeld: 1,
          coupon: b.coupon || null,
          whatsapp: Number(b.whatsapp),
        })
        .returning();
      return { order, fresh: true };
    });
    if (result.bill) return json(result.bill);
    const o = result.order;
    if (result.fresh) await notify(o, "Order received");
    return json({ id: o.id, total: o.total, method: o.paymentMethod }, 201);
  } catch (e) {
    return json(
      {
        error:
          e instanceof Conflict
            ? e.message
            : "Could not confirm checkout. Check My orders before retrying.",
      },
      409,
    );
  }
}
