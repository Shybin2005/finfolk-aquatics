import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { authorize, json, validWrite } from "../../../../lib/shop-access";
import { getDb } from "../../../../db";
import { products } from "../../../../db/schema";
const field = z.string().trim().min(1).max(120);
const text = z.string().trim().max(500).default("");
const input = z.object({
  id: z.string().optional(),
  version: z.number().int().optional(),
  name: field,
  category: z.enum([
    "Freshwater",
    "Marine",
    "Plants",
    "Equipment",
    "Food",
    "Accessories",
  ]),
  unit: field,
  detail: field,
  price: z.number().int().positive().max(1000000),
  image: z.string().max(2000).optional(),
  stock: z.number().int().min(0).max(1000000),
  low: z.number().int().min(0).max(100000),
  tank: text,
  temperature: text,
  compatibility: text,
  care: text,
  size: text,
  age: text,
  beginner: z.boolean().default(false),
});
export async function POST(req: Request) {
  const auth = await authorize(true);
  if (auth.error) return auth.error;
  if (!validWrite(req)) return json({ error: "Invalid request." }, 400);
  const body = await req.json().catch(() => null);
  const db = getDb();
  if (
    body?.action === "delete" &&
    typeof body.id === "string" &&
    Number.isInteger(body.version)
  ) {
    const removed = await db
      .update(products)
      .set({ removed: 1, version: sql`${products.version}+1` })
      .where(
        and(
          eq(products.id, body.id),
          eq(products.version, body.version),
          eq(products.removed, 0),
        ),
      )
      .returning();
    return removed.length
      ? json({ message: "Product removed." })
      : json({ error: "Refresh to see the latest stock." }, 409);
  }
  const parsed = input.safeParse(body);
  if (!parsed.success)
    return json({ error: "Check product details, price and inventory." }, 400);
  const {
    id,
    version,
    tank,
    temperature,
    compatibility,
    care,
    size,
    age,
    beginner,
    image,
    ...p
  } = parsed.data;
  if (
    image &&
    !/^https:\/\/[^\s]+$|^\/(aquatic\/[\w-]+\.webp|api\/media\?id=[a-f\d-]+|favicon\.svg)$/.test(
      image,
    )
  )
    return json({ error: "Use an HTTPS image link or upload a photo." }, 400);
  const values = {
    ...p,
    section: ["Freshwater", "Marine"].includes(p.category)
      ? "fish"
      : "supplies",
    image: image || "/favicon.svg",
    care: JSON.stringify({
      tank,
      temperature,
      compatibility,
      care,
      size,
      age,
      beginner,
    }),
  };
  if (id) {
    const saved = await db
      .update(products)
      .set({ ...values, version: sql`${products.version}+1` })
      .where(
        and(
          eq(products.id, id),
          eq(products.version, version ?? -1),
          eq(products.removed, 0),
        ),
      )
      .returning();
    return saved.length
      ? json({ message: "Product updated." })
      : json(
          { error: "Stock or details changed. Refresh before editing again." },
          409,
        );
  }
  await db
    .insert(products)
    .values({
      ...values,
      id: crypto.randomUUID(),
      createdBy: auth.user.userId,
      created: Date.now(),
    });
  return json({ message: "Added to shop." }, 201);
}
