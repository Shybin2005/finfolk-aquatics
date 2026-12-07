import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { media } from "../../../db/schema";
import { authorize } from "../../../lib/shop-access";
export async function GET(req: Request) {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const [row] = await getDb()
    .select()
    .from(media)
    .where(eq(media.id, new URL(req.url).searchParams.get("id") || ""));
  return row
    ? new Response(new Uint8Array(Buffer.from(row.data, "base64")), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, max-age=86400",
        },
      })
    : new Response(null, { status: 404 });
}
