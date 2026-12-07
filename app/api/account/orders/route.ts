import { and, eq, isNull } from "drizzle-orm";
import { listOrders } from "../../../../lib/order-list";
import { getDb } from "../../../../db";
import { orders } from "../../../../db/schema";
import { authorize, json, validWrite } from "../../../../lib/shop-access";
export const dynamic = "force-dynamic";
export function GET() {
  return listOrders(false);
}
export async function PATCH(req: Request) {
  const auth = await authorize();
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const b = await req.json().catch(() => null);
  if (typeof b?.id !== "string" || b.action !== "request")
    return json({ error: "Invalid request." }, 400);
  const rows = await getDb()
    .update(orders)
    .set({ issue: "Cancellation requested" })
    .where(
      and(
        eq(orders.id, b.id),
        eq(orders.customerId, auth.user.userId),
        isNull(orders.deliveredAt),
        isNull(orders.cancelledAt),
      ),
    )
    .returning();
  return rows.length
    ? json({ ok: true })
    : json({ error: "Order cannot be cancelled." }, 409);
}
