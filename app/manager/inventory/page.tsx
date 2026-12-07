import AccountShell from "../../../components/account-shell";
import ProductForm from "../../../components/product-form";
import { requireUser, isManager } from "../../../lib/account-auth";
import { redirect } from "next/navigation";
import { getCatalog } from "../../../lib/store";
export const dynamic = "force-dynamic";
export default async function Inventory() {
  if (!isManager(await requireUser())) redirect("/account");
  return (
    <AccountShell manager>
      <div className="pageHead">
        <a href="/manager">Manager desk</a>
        <h1>
          Inventory<em>.</em>
        </h1>
      </div>
      <ProductForm catalog={await getCatalog()} />
    </AccountShell>
  );
}
