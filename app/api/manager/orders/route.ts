import { z } from "zod";
import { eq, and, isNull, isNotNull, or, sql, ne } from "drizzle-orm";
import { getDb } from "../../../../db";
import { orders, products } from "../../../../db/schema";
import { listOrders } from "../../../../lib/order-list";
import { authorize, json, validWrite } from "../../../../lib/shop-access";
import { notify } from "../../../../lib/notify";
export const dynamic = "force-dynamic";
export function GET() {
  return listOrders(true);
}
const id = z.string().uuid();
const cost = z.number().int().min(0).max(100_000_000_000);
const changes = z.union([
  z.object({ id, action: z.enum(["paid", "accept", "deliver"]) }),
  z.object({
    id,
    action: z.enum(["cancel", "refund"]),
    reason: z.string().trim().min(1).max(120),
  }),
  z.object({
    id,
    action: z.literal("costs"),
    goodsPaise: cost,
    otherPaise: cost,
  }),
]);
export async function PATCH(req: Request) {
  const auth = await authorize(true);
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const parsed = changes.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Check the details." }, 400);
  const b = parsed.data,
    actor = auth.user.userId;
  const where = [eq(orders.id, b.id)];
  let values: Partial<typeof orders.$inferInsert>;
  if (b.action !== "refund") where.push(isNull(orders.cancelledAt));
  switch (b.action) {
    case "paid":
      values = { paidAt: Date.now(), paidBy: actor };
      where.push(
        isNull(orders.paidAt),
        ne(orders.paymentMethod, "razorpay"),
        or(
          ne(orders.paymentMethod, "upi"),
          isNotNull(orders.paymentReference),
        )!,
      );
      break;
    case "accept":
      values = { acceptedAt: Date.now(), acceptedBy: actor };
      where.push(
        isNull(orders.acceptedAt),
        or(eq(orders.paymentMethod, "cod"), isNotNull(orders.paidAt))!,
      );
      break;
    case "deliver":
      values = { deliveredAt: Date.now(), deliveredBy: actor };
      where.push(isNotNull(orders.acceptedAt), isNull(orders.deliveredAt));
      break;
    case "costs":
      values = { goodsPaise: b.goodsPaise, otherPaise: b.otherPaise };
      break;
    case "cancel":
      values = { cancelledAt: Date.now(), cancelReason: b.reason };
      where.push(isNull(orders.deliveredAt));
      break;
    case "refund":
      values = { refundAt: Date.now(), refundRef: b.reason };
      where.push(
        isNotNull(orders.cancelledAt),
        isNull(orders.refundAt),
        or(isNotNull(orders.paidAt), isNotNull(orders.paymentReference))!,
      );
      break;
  }
  const updated = await getDb().transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set(values)
      .where(and(...where))
      .returning();
    if (row && b.action === "cancel" && row.stockHeld) {
      for (const item of JSON.parse(row.items))
        await tx
          .update(products)
          .set({
            stock: sql`${products.stock}+${item.qty}`,
            version: sql`${products.version}+1`,
          })
          .where(eq(products.id, item.id));
      await tx.update(orders).set({ stockHeld: 0 }).where(eq(orders.id, b.id));
    }
    return row;
  });
  if (!updated)
    return json({ error: "Refresh the order and check its status." }, 409);
  if (b.action !== "costs")
    await notify(
      updated,
      {
        paid: "Payment received",
        accept: "Accepted",
        deliver: "Delivered",
        cancel: "Cancelled",
        refund: "Refund recorded",
      }[b.action],
    );
  return json({ ok: true });
}
