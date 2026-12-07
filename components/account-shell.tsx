import { FishSymbol } from "lucide-react";
import SignOut from "./sign-out";
export default function AccountShell({
  children,
  manager = false,
}: {
  children: React.ReactNode;
  manager?: boolean;
}) {
  return (
    <>
      <header>
        <div className="bar">
          <a className="logo" href="/shop">
            <FishSymbol />
            Finfolk<span>AQUATICS</span>
          </a>
          <div className="accountNav">
            <a href="/shop">Shop</a>
            <a href="/account">My orders</a>
            {manager && <a href="/manager">Manager desk</a>}
            <SignOut />
          </div>
        </div>
      </header>
      <main className="desk">{children}</main>
    </>
  );
}
