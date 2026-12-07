import Shop from "./shop";
import { getCatalog, getConfig } from "../lib/store";
import { requireUser } from "../lib/account-auth";
import { isManager } from "../lib/shop-access";

export default async function StorePage({
  view,
}: {
  view: "home" | "fish" | "supplies" | "bag" | "wishlist" | "search";
}) {
  const user = await requireUser();
  const catalog = await getCatalog();
  return (
    <Shop
      whatsapp={
        !!(
          process.env.WA_PHONE_ID &&
          process.env.WA_TEMPLATE &&
          process.env.WA_ACCESS_TOKEN &&
          process.env.WA_API_VERSION
        )
      }
      config={await getConfig()}
      gateway={
        !!(
          process.env.RAZORPAY_KEY_ID &&
          process.env.RAZORPAY_KEY_SECRET &&
          process.env.RAZORPAY_WEBHOOK_SECRET
        )
      }
      view={view}
      catalog={catalog}
      accountId={user.userId}
      signedIn={!!user}
      manager={isManager(user)}
      login="/"
    />
  );
}
