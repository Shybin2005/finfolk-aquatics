import AccountShell from "../../../components/account-shell";
import Business from "../../../components/business";
import { requireUser, isManager } from "../../../lib/account-auth";
import { redirect } from "next/navigation";
import { getConfig } from "../../../lib/store";
import { getDb } from "../../../db";
import { accounts, expenses, coupons, orders } from "../../../db/schema";
import { desc, eq, sql } from "drizzle-orm";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!isManager(await requireUser())) redirect("/account");
  const db = getDb();
  const customers = await db
    .select({
      id: accounts.id,
      email: accounts.email,
      blocked: accounts.blocked,
      count: sql<number>`count(${orders.id})`,
    })
    .from(accounts)
    .leftJoin(orders, eq(orders.customerId, accounts.id))
    .where(eq(accounts.role, "customer"))
    .groupBy(accounts.id);
  return (
    <AccountShell manager>
      <div className="pageHead">
        <a href="/manager">Manager desk</a>
        <h1>
          Business settings<em>.</em>
        </h1>
      </div>
      <Business
        config={await getConfig()}
        customers={customers}
        costs={await db.select().from(expenses).orderBy(desc(expenses.date))}
        codes={await db.select().from(coupons)}
      />
    </AccountShell>
  );
}
