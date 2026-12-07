import { desc, eq } from "drizzle-orm";
import { orders } from "../db/schema";
import { getDb } from "../db";
import { authorize, json } from "./shop-access";
import { catalog } from "./catalog";
export async function listOrders(manager: boolean) {
  const auth = await authorize(manager);
  if (auth.error) return auth.error;
  const rows = await getDb()
    .select()
    .from(orders)
    .where(manager ? undefined : eq(orders.customerId, auth.user.userId))
    .orderBy(desc(orders.created));
  return json(
    rows.map((row) => ({
      id: row.id,
      fee: row.fee,
      discount: row.discount,
      cancelledAt: row.cancelledAt,
      cancelReason: row.cancelReason,
      issue: row.issue,
      refundAt: row.refundAt,
      refundRef: row.refundRef,
      created: row.created,
      total: row.total,
      paymentMethod: row.paymentMethod,
      paidAt: row.paidAt,
      acceptedAt: row.acceptedAt,
      deliveredAt: row.deliveredAt,
      reference: row.paymentReference,
      items: JSON.parse(row.items).map(
        (item: { id: string; name?: string; qty: number; price: number }) => ({
          ...item,
          name:
            item.name || catalog.find((p) => p.id === item.id)?.name || item.id,
        }),
      ),
      ...(manager
        ? {
            goodsPaise: row.goodsPaise,
            otherPaise: row.otherPaise,
            name: row.name,
            phone: row.phone,
            address: row.address,
          }
        : {}),
    })),
  );
}
