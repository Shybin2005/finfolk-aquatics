import Shop from "../../components/store-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Shopping Bag | Finfolk Aquatics" };
export default function Page() {
  return <Shop view="bag" />;
}
