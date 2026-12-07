export type Order = {
  cancelledAt: number | null;
  cancelReason: string | null;
  refundAt: number | null;
  refundRef: string | null;
  issue: string | null;
  fee: number;
  discount: number;
  id: string;
  created: number;
  total: number;
  paymentMethod: string;
  reference: string | null;
  paidAt: number | null;
  acceptedAt: number | null;
  deliveredAt: number | null;
  goodsPaise?: number | null;
  otherPaise?: number | null;
  items: { id: string; name: string; qty: number; price: number }[];
  name?: string;
  phone?: string;
  address?: string;
};
export const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const status = (o: Order) =>
  o.cancelledAt
    ? "Cancelled"
    : o.deliveredAt
      ? "Delivered"
      : o.acceptedAt
        ? "Accepted"
        : "Pending";
export const profit = (o: Order) =>
  o.goodsPaise == null || o.otherPaise == null
    ? null
    : o.total * 100 - o.goodsPaise - o.otherPaise;
const day = 86400000;
const offset = 19800000;
function dayIndex(ms: number) {
  return Math.floor((ms + offset) / day);
}
export function metrics(orders: Order[], period: number, now = Date.now()) {
  const today = dayIndex(now);
  const completed = orders.filter(
    (o) =>
      !o.cancelledAt &&
      o.deliveredAt != null &&
      dayIndex(o.deliveredAt) <= today &&
      (!period || dayIndex(o.deliveredAt) > today - period),
  );
  const products = new Map<
    string,
    { name: string; units: number; sales: number }
  >();
  const trend = new Map<string, number>();
  let sales = 0,
    received = 0,
    costs = 0,
    missing = 0,
    units = 0;
  for (const o of completed) {
    sales += o.total;
    if (o.paidAt) received += o.total;
    const earned = profit(o);
    if (earned == null) missing++;
    else costs += o.total * 100 - earned;
    const stamp = new Date(o.deliveredAt! + offset)
      .toISOString()
      .slice(0, period ? 10 : 7);
    trend.set(stamp, (trend.get(stamp) || 0) + o.total);
    for (const item of o.items) {
      const entry = products.get(item.id) || {
        name: item.name,
        units: 0,
        sales: 0,
      };
      entry.units += item.qty;
      entry.sales += item.qty * item.price;
      products.set(item.id, entry);
      units += item.qty;
    }
  }
  const net = missing ? null : (sales * 100 - costs) / 100;
  return {
    count: completed.length,
    units,
    sales,
    received,
    costs: costs / 100,
    missing,
    net,
    margin: net !== null && sales ? (net / sales) * 100 : null,
    ranking: [...products.values()].sort((a, b) => b.sales - a.sales),
    trend: [...trend.entries()].sort(([a], [b]) => a.localeCompare(b)),
  };
}
