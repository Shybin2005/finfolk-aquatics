import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    address: text("address").notNull(),
    items: text("items").notNull(),
    total: integer("total").notNull(),
    created: integer("created").notNull(),
    customerId: text("customer_id"),
    paymentMethod: text("payment_method").notNull().default("cod"),
    paymentReference: text("payment_reference"),
    paidAt: integer("paid_at"),
    paidBy: text("paid_by"),
    acceptedAt: integer("accepted_at"),
    acceptedBy: text("accepted_by"),
    deliveredAt: integer("delivered_at"),
    deliveredBy: text("delivered_by"),
    goodsPaise: integer("goods_paise"),
    otherPaise: integer("other_paise"),
    cancelledAt: integer("cancelled_at"),
    refundAt: integer("refund_at"),
    refundRef: text("refund_ref"),
    cancelReason: text("cancel_reason"),
    coupon: text("coupon"),
    discount: integer("discount").notNull().default(0),
    fee: integer("fee").notNull().default(0),
    stockHeld: integer("stock_held").notNull().default(0),
    gatewayId: text("gateway_id").unique(),
    whatsapp: integer("whatsapp").notNull().default(0),
    paymentKey: text("payment_key").unique(),
    issue: text("issue"),
  },
  (t) => [index("orders_customer_created").on(t.customerId, t.created)],
);
export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  section: text("section").notNull(),
  category: text("category").notNull(),
  unit: text("unit").notNull(),
  detail: text("detail").notNull(),
  price: integer("price").notNull(),
  image: text("image").notNull(),
  created: integer("created").notNull(),
  createdBy: text("created_by").notNull(),
  stock: integer("stock").notNull().default(0),
  low: integer("low").notNull().default(3),
  removed: integer("removed").notNull().default(0),
  care: text("care").notNull().default("{}"),
  version: integer("version").notNull().default(0),
});
export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  hash: text("hash").notNull(),
  salt: text("salt").notNull(),
  role: text("role").notNull(),
  verifiedAt: integer("verified_at"),
  blocked: integer("blocked").notNull().default(0),
  created: integer("created").notNull(),
});
export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  account: text("account")
    .notNull()
    .references(() => accounts.id),
  expires: integer("expires").notNull(),
});
export const loginLimits = sqliteTable("login_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expires: integer("expires").notNull(),
});
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
export const media = sqliteTable("media", {
  id: text("id").primaryKey(),
  data: text("data").notNull(),
});
export const mailTokens = sqliteTable("mail_tokens", {
  token: text("token").primaryKey(),
  owner: text("owner").notNull(),
  kind: text("kind").notNull(),
  expires: integer("expires").notNull(),
});
export const expenses = sqliteTable("expenses", {
  id: text("id").primaryKey(),
  date: text("date").notNull(),
  label: text("label").notNull(),
  paise: integer("paise").notNull(),
});
export const coupons = sqliteTable("coupons", {
  code: text("code").primaryKey(),
  percent: integer("percent").notNull(),
  until: text("until").notNull(),
});
export const reviews = sqliteTable("reviews", {
  id: text("id").primaryKey(),
  product: text("product").notNull(),
  owner: text("owner").notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull(),
  created: integer("created").notNull(),
});
