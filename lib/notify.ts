import { orders } from "../db/schema";
export async function notify(
  order: typeof orders.$inferSelect,
  status: string,
) {
  const {
    WA_PHONE_ID,
    WA_ACCESS_TOKEN,
    WA_TEMPLATE,
    WA_API_VERSION,
    WA_LANGUAGE,
  } = process.env;
  if (
    !order.whatsapp ||
    !WA_PHONE_ID ||
    !WA_ACCESS_TOKEN ||
    !WA_TEMPLATE ||
    !WA_API_VERSION
  )
    return;
  try {
    const res = await fetch(
      "https://graph.facebook.com/" +
        WA_API_VERSION +
        "/" +
        WA_PHONE_ID +
        "/messages",
      {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: "Bearer " + WA_ACCESS_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: "91" + order.phone,
          type: "template",
          template: {
            name: WA_TEMPLATE,
            language: { code: WA_LANGUAGE || "en" },
            components: [
              {
                type: "body",
                parameters: [order.id.slice(0, 8).toUpperCase(), status].map(
                  (text) => ({ type: "text", text }),
                ),
              },
            ],
          },
        }),
      },
    );
    if (!res.ok) console.error("Order notification failed", res.status);
  } catch {
    console.error("Order notification unavailable");
  }
}
