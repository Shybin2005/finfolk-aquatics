import Shop from "../../components/store-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Wishlist | Finfolk Aquatics" };
export default function Page() {
  return <Shop view="wishlist" />;
}
