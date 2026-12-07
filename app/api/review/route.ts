import { and, eq, isNull, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { orders, reviews } from "../../../db/schema";
import { getDb } from "../../../db";
import { authorize, json, validWrite } from "../../../lib/shop-access";
export async function POST(req: Request) {
  const auth = await authorize();
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const b = z
    .object({
      id: z.string().uuid(),
      product: z.string().min(1).max(80),
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(1).max(500),
    })
    .safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: "Check the review." }, 400);
  const owner = auth.user.userId,
    { id, product, rating, comment } = b.data,
    db = getDb();
  const [o] = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.id, id),
        eq(orders.customerId, owner),
        isNotNull(orders.deliveredAt),
        isNull(orders.cancelledAt),
      ),
    );
  if (!o || !JSON.parse(o.items).some((i: { id: string }) => i.id === product))
    return json({ error: "Only delivered purchases can be reviewed." }, 403);
  const data = { rating, comment, created: Date.now() };
  await db
    .insert(reviews)
    .values({ id: owner + ":" + product, owner, product, ...data })
    .onConflictDoUpdate({ target: reviews.id, set: data });
  return json({ ok: true });
}
