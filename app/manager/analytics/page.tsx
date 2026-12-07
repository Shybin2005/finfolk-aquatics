import { getDb } from "../../../db";
import { expenses } from "../../../db/schema";
import { redirect } from "next/navigation";
import { requireUser, isManager } from "../../../lib/account-auth";
import AccountShell from "../../../components/account-shell";
import Orders from "../../../components/order-desk";
export const dynamic = "force-dynamic";
export const metadata = { title: "Business analytics | Finfolk Aquatics" };
export default async function Page() {
  const user = await requireUser();
  if (!isManager(user)) redirect("/account");
  return (
    <AccountShell manager>
      <div className="pageHead">
        <a href="/manager">Manager desk</a> / Reports
        <h1>
          Business analytics<em>.</em>
        </h1>
      </div>
      <a className="secondary" href="/api/manager/export">
        Download all sales and expenses · Excel
      </a>
      <Orders
        manager
        analytics
        expenses={await getDb().select().from(expenses)}
      />
    </AccountShell>
  );
}
