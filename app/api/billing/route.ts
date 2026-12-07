import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "../../../db";
import { orders } from "../../../db/schema";
import { authorize, json, validWrite } from "../../../lib/shop-access";
export async function POST(req: Request) {
  const auth = await authorize();
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const parsed = z
    .object({
      id: z.string().uuid(),
      reference: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{8,40}$/),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return json(
      {
        error:
          "Use the 8–40 character transaction reference from your UPI app.",
      },
      400,
    );
  const { id, reference } = parsed.data;
  try {
    const rows = await getDb()
      .update(orders)
      .set({ paymentReference: reference, paymentKey: "upi:" + reference })
      .where(
        and(
          eq(orders.id, id),
          eq(orders.customerId, auth.user.userId),
          eq(orders.paymentMethod, "upi"),
          isNull(orders.cancelledAt),
          isNull(orders.paidAt),
          isNull(orders.paymentReference),
        ),
      )
      .returning({ id: orders.id });
    if (!rows.length)
      return json(
        { error: "Refresh My orders to see the latest payment status." },
        409,
      );
    return json({ ok: true });
  } catch {
    return json(
      {
        error:
          "Could not save that reference. Check whether it was already used. Do not pay again.",
      },
      409,
    );
  }
}
