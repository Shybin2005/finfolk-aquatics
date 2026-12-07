import Shop from "../../components/store-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Live Fish | Finfolk Aquatics" };
export default function Page() {
  return <Shop view="fish" />;
}
