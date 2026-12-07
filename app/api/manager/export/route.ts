import { workbook } from "../../../../lib/workbook";
import { getDb } from "../../../../db";
import { orders, expenses } from "../../../../db/schema";
import { authorize } from "../../../../lib/shop-access";
export async function GET() {
  const auth = await authorize(true);
  if (auth.error) return auth.error;
  const { sheet, save } = workbook();
  const sales = sheet("Orders", [
    "Order",
    "Placed IST",
    "Delivered IST",
    "Paid IST",
    "Cancelled IST",
    "Refund recorded IST",
    "Delivery INR",
    "Discount INR",
    "Total INR",
    "Goods INR",
    "Other INR",
    "Delivered profit INR",
  ]);
  const items = sheet("Items", [
    "Order",
    "Product",
    "Quantity",
    "Unit price INR",
  ]);
  const costs = sheet("Expenses", ["Date", "Expense", "INR"]);
  const date = (n: number | null) =>
    n
      ? new Date(n + 19800000).toISOString().slice(0, 19).replace("T", " ")
      : "";
  for (const o of await getDb().select().from(orders)) {
    sales.addRow([
      o.id,
      date(o.created),
      date(o.deliveredAt),
      date(o.paidAt),
      date(o.cancelledAt),
      date(o.refundAt),
      o.fee,
      o.discount,
      o.total,
      o.goodsPaise == null ? null : o.goodsPaise / 100,
      o.otherPaise == null ? null : o.otherPaise / 100,
      !o.deliveredAt ||
      o.cancelledAt ||
      o.goodsPaise == null ||
      o.otherPaise == null
        ? null
        : o.total - (o.goodsPaise + o.otherPaise) / 100,
    ]);
    for (const i of JSON.parse(o.items))
      items.addRow([o.id, i.name || i.id, i.qty, i.price]);
  }
  for (const e of await getDb().select().from(expenses))
    costs.addRow([e.date, e.label, e.paise / 100]);
  return new Response(Buffer.from(save()), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=Finfolk-sales.xlsx",
      "Cache-Control": "private, no-store",
    },
  });
}
