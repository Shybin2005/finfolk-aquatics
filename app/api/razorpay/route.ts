import { createHmac, timingSafeEqual } from "node:crypto";
import { eq, and, isNull } from "drizzle-orm";
import { getDb } from "../../../db";
import { orders } from "../../../db/schema";
import { authorize, json, validWrite } from "../../../lib/shop-access";
import { notify } from "../../../lib/notify";
export async function POST(req: Request) {
  const {
    RAZORPAY_KEY_ID: key,
    RAZORPAY_KEY_SECRET: secret,
    RAZORPAY_WEBHOOK_SECRET: hook,
  } = process.env;
  if (!key || !secret || !hook)
    return json({ error: "Gateway disabled." }, 503);
  const db = getDb(),
    sig = req.headers.get("x-razorpay-signature");
  if (sig) {
    const raw = await req.text();
    if (
      !/^[0-9a-f]{64}$/.test(sig) ||
      !timingSafeEqual(
        Buffer.from(sig, "hex"),
        createHmac("sha256", hook).update(raw).digest(),
      )
    )
      return json({}, 403);
    const data = JSON.parse(raw),
      p = data.payload?.payment?.entity;
    if (data.event !== "payment.captured") return json({ ok: true });
    if (
      !p?.order_id ||
      !p.id ||
      p.currency !== "INR" ||
      p.status !== "captured" ||
      !Number.isSafeInteger(p.amount)
    )
      return json({}, 400);
    const [row] = await db
      .update(orders)
      .set({
        paidAt: Date.now(),
        paymentReference: p.id,
        paymentKey: "gateway:" + p.id,
      })
      .where(
        and(
          eq(orders.gatewayId, p.order_id),
          eq(orders.paymentMethod, "razorpay"),
          eq(orders.total, p.amount / 100),
          isNull(orders.paidAt),
        ),
      )
      .returning();
    if (row && !row.cancelledAt) await notify(row, "Payment received");
    return json({ ok: true });
  }
  const auth = await authorize();
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({}, 400);
  const b = await req.json().catch(() => null);
  if (typeof b?.id !== "string") return json({}, 400);
  const filter = and(
    eq(orders.id, b.id),
    eq(orders.customerId, auth.user.userId),
    eq(orders.paymentMethod, "razorpay"),
    isNull(orders.paidAt),
    isNull(orders.cancelledAt),
  );
  const [o] = await db.select().from(orders).where(filter);
  if (!o) return json({ error: "Order unavailable." }, 409);
  const amount = o.total * 100;
  if (!o.gatewayId) {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization:
          "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount, currency: "INR", receipt: o.id }),
    });
    if (!res.ok) return json({ error: "Gateway unavailable." }, 502);
    const gateway = await res.json();
    if (!gateway.id || gateway.amount !== amount || gateway.currency !== "INR")
      return json({}, 502);
    await db
      .update(orders)
      .set({ gatewayId: gateway.id })
      .where(and(filter, isNull(orders.gatewayId)));
  }
  const [current] = await db.select().from(orders).where(filter);
  return current?.gatewayId
    ? json({ key, orderId: current.gatewayId, amount })
    : json({ error: "Refresh your orders." }, 409);
}
