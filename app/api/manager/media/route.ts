import { authorize, json } from "../../../../lib/shop-access";
import { getDb } from "../../../../db";
import { media } from "../../../../db/schema";
import sharp from "sharp";
export async function POST(req: Request) {
  const auth = await authorize(true);
  if (auth.error) return auth.error;
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    !["image/jpeg", "image/png", "image/webp"].includes(
      req.headers.get("content-type") || "",
    ) ||
    Number(req.headers.get("content-length")) > 4000000
  )
    return json({ error: "Choose JPG, PNG or WebP under 4 MB." }, 400);
  try {
    const bytes = Buffer.from(await req.arrayBuffer());
    const source = sharp(bytes, { limitInputPixels: 25000000 });
    if (
      bytes.length > 4000000 ||
      !["jpeg", "png", "webp"].includes((await source.metadata()).format || "")
    )
      throw Error();
    const image = await source
      .rotate()
      .resize(1100, 850, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    const id = crypto.randomUUID();
    await getDb()
      .insert(media)
      .values({ id, data: image.toString("base64") });
    return json({ url: "/api/media?id=" + id });
  } catch {
    return json(
      { error: "Could not process this photo. Try a smaller image." },
      400,
    );
  }
}
