import AccountShell from "../../components/account-shell";
import Orders from "../../components/order-desk";
import ProductForm from "../../components/product-form";
import { requireUser } from "../../lib/account-auth";
import { isManager } from "../../lib/shop-access";
export const dynamic = "force-dynamic";
export const metadata = { title: "Manager desk | Finfolk Aquatics" };
export default async function Page() {
  const user = await requireUser();
  if (!isManager(user))
    return (
      <AccountShell>
        <div className="pageHead">
          <h1>Manager access required.</h1>
          <a href="/account">View my orders</a>
        </div>
      </AccountShell>
    );
  return (
    <AccountShell manager>
      <div className="pageHead">
        <div className="kicker">
          <span />
          SHOP MANAGEMENT
        </div>
        <h1>
          Manager desk<em>.</em>
        </h1>
        <div className="reportHead">
          <p>Review orders, record costs and track deliveries.</p>
          <a className="secondary" href="/manager/inventory">
            Inventory
          </a>
          <a className="secondary" href="/manager/business">
            Business settings
          </a>
          <a className="secondary" href="/manager/analytics">
            Business analytics
          </a>
        </div>
      </div>
      <div className="deskLayout">
        <section>
          <h2>Order queue</h2>
          <Orders manager />
        </section>
        <ProductForm />
      </div>
    </AccountShell>
  );
}
