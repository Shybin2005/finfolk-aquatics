"use client";
import { useState } from "react";
import {
  indiaDate,
  deliveryText,
  returnsText,
  type Config,
} from "../lib/config";
import { money } from "../lib/order-metrics";
export default function Business({
  config,
  customers,
  costs,
  codes,
}: {
  config: Config;
  customers: { email: string; id: string; blocked: number; count: number }[];
  costs: { id: string; date: string; label: string; paise: number }[];
  codes: { code: string; until: string; percent: number }[];
}) {
  const [query, search] = useState(""),
    [month, select] = useState(indiaDate().slice(0, 7)),
    [busy, setBusy] = useState(false);
  async function send(data: object) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/manager/business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw Error((await res.json()).error);
      location.reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Try again.");
      setBusy(false);
    }
  }
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    send({
      ...data,
      action: e.currentTarget.id,
      percent: Number(data.percent),
      paise: Math.round(Number(data.cost) * 100),
    });
  }
  const selected = costs.filter((c) => c.date.startsWith(month));
  return (
    <div className="reportsGrid business">
      <div>
        <section className="entryForm">
          <h2>Delivery & policies</h2>
          <p>
            {deliveryText} {returnsText}
          </p>
          <form id="shop" onSubmit={save}>
            {Object.entries({
              pins: "Serviceable PIN codes, comma separated",
              contact: "Shop contact",
              guarantee: "Live-arrival policy",
              delivery: "Delivery information",
              privacy: "Privacy notice",
              terms: "Terms of sale",
            }).map(([k, title]) => (
              <label key={k}>
                {title}
                <textarea
                  name={k}
                  defaultValue={config[k as keyof Config]}
                  maxLength={k === "pins" ? 5000 : 2000}
                />
              </label>
            ))}
            <button disabled={busy} className="primary wide">
              Save shop settings
            </button>
          </form>
        </section>
        <section className="entryForm">
          <h2>Customers</h2>
          <label>
            Find by email
            <input value={query} onChange={(e) => search(e.target.value)} />
          </label>
          {customers
            .filter((c) => c.email.includes(query.trim().toLowerCase()))
            .map((c) => (
              <div className="summary" key={c.id}>
                <span>
                  {c.email} · {c.count} orders
                </span>
                <button
                  onClick={() => {
                    if (confirm("Change account access for " + c.email + "?"))
                      send({ action: "block", id: c.id, blocked: !c.blocked });
                  }}
                >
                  {c.blocked ? "Unblock" : "Block"}
                </button>
              </div>
            ))}
        </section>
      </div>
      <div>
        <section className="entryForm">
          <h2>Discount coupons</h2>
          <form id="coupon" onSubmit={save}>
            <label>
              Code
              <input name="code" required minLength={2} maxLength={30} />
            </label>
            <label>
              Percentage off
              <input name="percent" type="number" min="1" max="99" required />
            </label>
            <label>
              Valid through (IST)
              <input type="date" name="until" min={indiaDate()} required />
            </label>
            <button disabled={busy} className="primary wide">
              Save coupon
            </button>
          </form>
          {codes.map((c) => (
            <div className="summary" key={c.code}>
              <span>
                {c.code} · {c.percent}% · {c.until}
              </span>
              <button
                onClick={() => send({ action: "removeCoupon", code: c.code })}
              >
                Disable
              </button>
            </div>
          ))}
        </section>
        <section className="entryForm">
          <h2>Monthly expenses</h2>
          <p>Enter overheads separately from individual order costs.</p>
          <form id="expense" onSubmit={save}>
            <label>
              Expense
              <input
                name="label"
                required
                maxLength={100}
                placeholder="Rent, electricity…"
              />
            </label>
            <label>
              Amount (₹)
              <input
                type="number"
                name="cost"
                min="0.01"
                step="0.01"
                required
              />
            </label>
            <label>
              Date
              <input
                name="date"
                type="date"
                defaultValue={indiaDate()}
                required
              />
            </label>
            <button disabled={busy} className="primary wide">
              Record expense
            </button>
          </form>
          <label>
            Month
            <input
              type="month"
              value={month}
              onChange={(e) => select(e.target.value)}
            />
          </label>
          <strong>
            {money(selected.reduce((sum, c) => sum + c.paise, 0) / 100)}
          </strong>
          {selected.map((c) => (
            <div className="summary" key={c.id}>
              <span>
                {c.date} · {c.label} · {money(c.paise / 100)}
              </span>
              <button
                onClick={() => {
                  if (confirm("Remove this expense?"))
                    send({ action: "removeExpense", id: c.id });
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
