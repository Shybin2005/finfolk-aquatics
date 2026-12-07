"use client";
import { useEffect, useState } from "react";
import { Check, Package, RefreshCw } from "lucide-react";
import { money, status, profit, type Order } from "../lib/order-metrics";
import Review from "./review";
import Payment from "./payment";
import Analytics from "./analytics";
const date = (n: number) =>
  new Date(n).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
export default function Orders({
  manager,
  analytics = false,
  expenses = [],
}: {
  expenses?: { date: string; paise: number }[];
  manager: boolean;
  analytics?: boolean;
}) {
  const [rows, setRows] = useState<Order[] | null>(null),
    [revision, refresh] = useState(0),
    [error, setError] = useState(""),
    [actionError, setActionError] = useState(""),
    [busy, setBusy] = useState(""),
    [filter, setFilter] = useState("All");
  useEffect(() => {
    if (
      manager &&
      new URLSearchParams(location.search).get("filter") === "costs"
    )
      setFilter("Costs needed");
  }, [manager]);
  const url = manager ? "/api/manager/orders" : "/api/account/orders";
  useEffect(() => {
    const control = new AbortController();
    let fetching = false;
    async function load() {
      if (fetching) return;
      fetching = true;
      try {
        const res = await fetch(url, {
          cache: "no-store",
          signal: control.signal,
        });
        if (!res.ok) throw Error();
        const data = (await res.json()) as Order[];
        if (!control.signal.aborted) {
          setRows(data);
          setError("");
        }
      } catch {
        if (!control.signal.aborted)
          setError(
            "Could not refresh orders. Check your connection or sign in again.",
          );
      } finally {
        fetching = false;
      }
    }
    load();
    const timer = setInterval(load, 10000);
    window.addEventListener("focus", load);
    return () => {
      control.abort();
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [url, revision]);
  async function update(
    id: string,
    action: string,
    costs?: { goodsPaise: number; otherPaise: number } | { reason: string },
  ) {
    if (busy) return false;
    setBusy(id);
    setActionError("");
    try {
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, ...costs }),
      });
      const result = (await res.json()) as { error?: string };
      if (!res.ok) throw Error(result.error || "Could not update order.");
      refresh((i) => i + 1);
      return true;
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Please try again.");
      return false;
    } finally {
      setBusy("");
    }
  }
  if (analytics)
    return (
      <>
        {error && <p role="alert">{error}</p>}
        {rows ? (
          <Analytics expenses={expenses} orders={rows} />
        ) : (
          !error && <p>Loading reports…</p>
        )}
      </>
    );
  const visible = rows?.filter(
    (o) =>
      filter === "All" ||
      status(o) === filter ||
      (filter === "Costs needed" && o.deliveredAt && profit(o) === null),
  );
  const filters = ["All", "Pending", "Accepted", "Delivered", "Cancelled"];
  if (manager) filters.push("Costs needed");
  return (
    <>
      <div className="deskTools">
        <div className="chips">
          {filters.map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
        <button
          className="refresh"
          aria-label="Refresh orders"
          onClick={() => refresh((i) => i + 1)}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      {(error || actionError) && <p role="alert">{actionError || error}</p>}
      {rows === null && !error && <p>Loading orders…</p>}
      {visible?.length === 0 && (
        <div className="empty orderCard">
          <Package />
          <h3>
            {filter === "All"
              ? "No orders yet"
              : "No " + filter.toLowerCase() + " orders"}
          </h3>
          {!manager && filter === "All" && (
            <a className="primary" href="/live-fish">
              Browse live fish
            </a>
          )}
        </div>
      )}
      {visible?.map((o) => (
        <article key={o.id} className="orderCard">
          <div className="orderTop">
            <div>
              <small>{date(o.created)} IST</small>
              <h3>Order #{o.id.slice(0, 8).toUpperCase()}</h3>
            </div>
            <span className={"pill " + (o.acceptedAt ? "accepted" : "")}>
              {status(o)}
            </span>
          </div>
          {o.items.map((i) => (
            <div className="summary" key={i.id}>
              <span>
                {i.name} × {i.qty}
              </span>
              <span>{money(i.qty * i.price)}</span>
            </div>
          ))}
          {o.discount > 0 && (
            <div className="summary">
              <span>Coupon</span>
              <span>−{money(o.discount)}</span>
            </div>
          )}
          <div className="summary">
            <span>Delivery</span>
            <span>{o.fee ? money(o.fee) : "Free"}</span>
          </div>
          <div className="summary total">
            <strong>Total</strong>
            <strong>{money(o.total)}</strong>
          </div>
          <p>
            <b>{o.paymentMethod.toUpperCase()}</b> ·{" "}
            {o.refundAt
              ? "Refund recorded · " + o.refundRef
              : o.paidAt
                ? "Received"
                : o.cancelledAt
                  ? "Cancelled"
                  : o.reference
                    ? "Awaiting verification"
                    : o.paymentMethod === "cod"
                      ? "Due on delivery"
                      : "Awaiting payment"}
            {o.reference && <> · Ref {o.reference}</>}
          </p>
          {manager && (
            <p>
              <b>Delivery</b> · {o.name} · {o.phone}
              <br />
              {o.address}
            </p>
          )}
          <div className="deskActions">
            <a href={"/api/receipt?id=" + o.id}>Download PDF invoice</a>
            {!manager && !o.cancelledAt && !o.deliveredAt && !o.issue && (
              <button
                className="secondary"
                onClick={() => {
                  if (confirm("Request cancellation from the shop?"))
                    update(o.id, "request");
                }}
              >
                Request cancellation
              </button>
            )}
          </div>
          {o.issue && !o.cancelledAt && <p className="warn">{o.issue}</p>}
          {!manager &&
            !o.cancelledAt &&
            !o.paidAt &&
            !o.reference &&
            ["upi", "razorpay"].includes(o.paymentMethod) && (
              <Payment id={o.id} total={o.total} method={o.paymentMethod} />
            )}
          {!manager && o.deliveredAt && <Review order={o} />}
          {o.cancelledAt ? (
            <div className="costNote">
              Cancelled · {o.cancelReason}
              {(o.paidAt || o.reference) && !o.refundAt && (
                <p>Payment reconciliation pending</p>
              )}
              {manager && (o.paidAt || o.reference) && !o.refundAt && (
                <button
                  className="secondary"
                  onClick={() => {
                    const reason = prompt(
                      "Enter the refund reference after returning the funds outside Finfolk",
                    );
                    if (reason) update(o.id, "refund", { reason });
                  }}
                >
                  Record external refund
                </button>
              )}
            </div>
          ) : (
            <>
              <div
                className={"orderMessage " + (o.acceptedAt ? "confirmed" : "")}
                aria-live="polite"
              >
                {o.deliveredAt ? (
                  <>
                    <Check size={16} />
                    Delivered · {date(o.deliveredAt)} IST
                  </>
                ) : o.acceptedAt ? (
                  <>
                    <Check size={16} />
                    {manager
                      ? "Accepted"
                      : "Your order was accepted by the manager"}{" "}
                    · {date(o.acceptedAt)} IST
                  </>
                ) : manager ? (
                  "Awaiting your acceptance."
                ) : (
                  "Your order is waiting for the manager to accept it."
                )}
              </div>
              {manager && (
                <CostEditor
                  order={o}
                  busy={!!busy}
                  save={(goodsPaise, otherPaise) =>
                    update(o.id, "costs", { goodsPaise, otherPaise })
                  }
                />
              )}
              {manager && (
                <div className="deskActions">
                  {o.acceptedAt && !o.deliveredAt && (
                    <button
                      className="primary"
                      disabled={!!busy}
                      onClick={() => update(o.id, "deliver")}
                    >
                      Mark delivered
                    </button>
                  )}
                  {!o.paidAt &&
                    o.paymentMethod !== "razorpay" &&
                    (o.paymentMethod !== "upi" || o.reference) && (
                      <button
                        className="secondary"
                        disabled={!!busy}
                        onClick={() => update(o.id, "paid")}
                      >
                        Confirm payment received
                      </button>
                    )}
                  {!o.acceptedAt && (
                    <button
                      className="primary"
                      disabled={
                        !!busy || (o.paymentMethod !== "cod" && !o.paidAt)
                      }
                      onClick={() => update(o.id, "accept")}
                    >
                      Accept order
                    </button>
                  )}
                  {!o.deliveredAt && (
                    <button
                      onClick={() => {
                        const reason = prompt(
                          "Reason for cancellation (stock will be released)",
                        );
                        if (reason) update(o.id, "cancel", { reason });
                      }}
                    >
                      Cancel order
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </article>
      ))}
    </>
  );
}

function CostEditor({
  order,
  busy,
  save,
}: {
  order: Order;
  busy: boolean;
  save: (goods: number, other: number) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const value = profit(order);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const paise = (key: string) => Math.round(Number(data.get(key)) * 100);
    if (await save(paise("goods"), paise("other"))) setEditing(false);
  }
  return (
    <div className="costEditor">
      <div className="summary">
        <span>
          {value === null
            ? "Order costs missing"
            : (order.deliveredAt ? "Order profit " : "Estimated profit ") +
              money(value / 100)}
        </span>
        <button className="costButton" onClick={() => setEditing(!editing)}>
          {editing ? "Cancel" : value === null ? "Add costs" : "Edit costs"}
        </button>
      </div>
      {editing && (
        <form onSubmit={submit}>
          <div className="formPair">
            <label>
              Product cost for all items (₹)
              <input
                name="goods"
                type="number"
                required
                min="0"
                max="1000000000"
                step="0.01"
                defaultValue={
                  order.goodsPaise == null ? "" : order.goodsPaise / 100
                }
              />
            </label>
            <label>
              Delivery, packing &amp; other costs (₹)
              <input
                name="other"
                type="number"
                required
                min="0"
                max="1000000000"
                step="0.01"
                defaultValue={(order.otherPaise ?? 0) / 100}
              />
            </label>
          </div>
          <button className="secondary" disabled={busy}>
            Save costs
          </button>
        </form>
      )}
    </div>
  );
}
