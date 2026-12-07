import Shop from "../../components/store-page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Aquarium Supplies | Finfolk Aquatics" };
export default function Page() {
  return <Shop view="supplies" />;
}
