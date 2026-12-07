import { desc, eq } from "drizzle-orm";
import { getDb } from "../db";
import { products, reviews, settings } from "../db/schema";
import { defaults, emptyCare, type Config } from "./config";
export async function getConfig(): Promise<Config> {
  const [row] = await getDb()
    .select()
    .from(settings)
    .where(eq(settings.key, "store"));
  return { ...defaults, ...JSON.parse(row?.value || "{}") };
}
export async function getCatalog() {
  const db = getDb();
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.removed, 0))
    .orderBy(desc(products.created));
  const feedback = await db
    .select({
      product: reviews.product,
      rating: reviews.rating,
      comment: reviews.comment,
    })
    .from(reviews)
    .orderBy(desc(reviews.created));
  return rows.map(({ createdBy, created, removed, care, ...p }) => ({
    ...p,
    care: { ...emptyCare, ...JSON.parse(care) } as typeof emptyCare,
    reviews: feedback.filter((r) => r.product === p.id),
  }));
}
