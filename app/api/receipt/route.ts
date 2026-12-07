import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { orders } from "../../../db/schema";
import { authorize, json, isManager } from "../../../lib/shop-access";
import { getConfig } from "../../../lib/store";
export async function GET(req: Request) {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const [o] = await getDb()
    .select()
    .from(orders)
    .where(eq(orders.id, new URL(req.url).searchParams.get("id") || ""));
  if (!o || (!isManager(auth.user) && o.customerId !== auth.user.userId))
    return json({ error: "Order unavailable." }, 404);
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage(),
    y = 795;
  function line(text: string, size = 12) {
    const cleaned = text.replace(/₹/g, "Rs. ").replace(/[^\x20-\x7E]/g, "?");
    for (const part of cleaned.match(/.{1,72}/g) || []) {
      if (y < 52) {
        page = doc.addPage();
        y = 795;
      }
      page.drawText(part, {
        x: 45,
        y,
        font,
        size,
        color: rgb(0.05, 0.2, 0.14),
      });
      y -= size + 10;
    }
  }
  line("FINFOLK AQUATICS", 24);
  line("Order invoice " + o.id.slice(0, 8).toUpperCase(), 18);
  line((await getConfig()).contact);
  line(
    new Date(o.created).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) +
      " IST",
  );
  line(o.name + "  " + o.phone);
  line(o.address);
  y -= 12;
  for (const i of JSON.parse(o.items))
    line(
      (i.name || i.id) +
        "  x " +
        i.qty +
        "  @ Rs. " +
        i.price +
        " = Rs. " +
        i.qty * i.price,
    );
  line("Discount  Rs. " + o.discount);
  line("Delivery  Rs. " + o.fee);
  line("Total  Rs. " + o.total, 18);
  line(
    "Status  " +
      (o.refundAt
        ? "Refund recorded"
        : o.cancelledAt
          ? "Cancelled"
          : o.paidAt
            ? "Payment received"
            : "Payment pending"),
  );
  line("No returns.");
  return new Response(Buffer.from(await doc.save()), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        "attachment; filename=Finfolk-" + o.id.slice(0, 8) + ".pdf",
      "Cache-Control": "private, no-store",
    },
  });
}
