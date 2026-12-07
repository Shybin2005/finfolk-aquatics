import AccountShell from "../../components/account-shell";
import Orders from "../../components/order-desk";
import { requireUser } from "../../lib/account-auth";
import { isManager } from "../../lib/shop-access";
export const dynamic = "force-dynamic";
export const metadata = { title: "My orders | Finfolk Aquatics" };
export default async function Page() {
  const user = await requireUser();
  return (
    <AccountShell manager={isManager(user)}>
      <div className="pageHead">
        <div className="kicker">
          <span />
          MY ACCOUNT
        </div>
        <h1>
          My orders<em>.</em>
        </h1>
        <p>Signed in as {user.displayName}</p>
      </div>
      <Orders manager={false} />
    </AccountShell>
  );
}
