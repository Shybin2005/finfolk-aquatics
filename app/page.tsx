import { redirect } from "next/navigation";
import Login from "../components/login";
import { getUser, isManager } from "../lib/account-auth";
export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in | Finfolk Aquatics" };
export default async function Page() {
  const user = await getUser();
  if (user) redirect(isManager(user) ? "/manager" : "/shop");
  return <Login setupKey />;
}
