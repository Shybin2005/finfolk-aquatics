"use client";
import { useState } from "react";
import { money } from "../lib/order-metrics";
import {
  priceOrder,
  serviceable,
  deliveryText,
  returnsText,
  type Config,
} from "../lib/config";
import Payment from "./payment";
export default function Checkout({
  items,
  id,
  config,
  whatsapp,
  gateway,
  onComplete,
}: {
  items: { name: string; id: string; qty: number; price: number }[];
  id: string;
  config: Config;
  whatsapp: boolean;
  gateway: boolean;
  onComplete: () => void;
}) {
  const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
  const [bill, setBill] = useState(priceOrder(subtotal)),
    [pin, setPin] = useState(""),
    [code, setCode] = useState(""),
    [applied, apply] = useState(""),
    [error, warn] = useState(""),
    [busy, setBusy] = useState(false);
  const [receipt, finish] = useState<{
    method: string;
    total: number;
    id: string;
  } | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const quote = !!code && code !== applied;
    const form = new FormData(event.currentTarget);
    const body = {
      ...Object.fromEntries(form),
      whatsapp: form.has("whatsapp"),
      id,
      coupon: code,
      quote,
      expected: bill.total,
      items: items.map(({ id, qty }) => ({ id, qty })),
    };
    setBusy(true);
    warn("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (quote) {
        apply(code);
        setBill(data);
        return;
      }
      finish(data);
      onComplete();
    } catch (e) {
      warn(e instanceof Error ? e.message : "Check My orders before retrying.");
    } finally {
      setBusy(false);
    }
  }
  if (receipt)
    return (
      <section>
        <p>Order #{receipt.id.slice(0, 8).toUpperCase()} saved</p>
        {receipt.method === "cod" ? (
          <p>Pay {money(receipt.total)} on delivery.</p>
        ) : (
          <Payment {...receipt} />
        )}
        <a className="secondary wide" href="/account">
          My orders
        </a>
      </section>
    );
  return (
    <form onSubmit={submit}>
      {items.map((i) => (
        <div className="summary" key={i.id}>
          <span>
            {i.name} × {i.qty}
          </span>
          <b>{money(i.price * i.qty)}</b>
        </div>
      ))}
      <label>
        Full name
        <input name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label>
        Mobile number
        <input
          name="phone"
          required
          pattern="[0-9]{10}"
          inputMode="tel"
          placeholder="10-digit mobile number"
        />
      </label>
      <label>
        Address
        <textarea
          name="address"
          required
          minLength={8}
          maxLength={600}
          placeholder="House, street and city"
        />
      </label>
      <label>
        Delivery PIN
        <input
          name="pin"
          inputMode="numeric"
          pattern="[1-9][0-9]{5}"
          required
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
        />
      </label>
      {pin.length === 6 && (
        <p role="status">
          {serviceable(config, pin)
            ? "Delivery available"
            : config.pins
              ? "Outside our delivery area"
              : "Delivery areas await shop confirmation."}
        </p>
      )}
      <label>
        Coupon (optional)
        <input
          value={code}
          maxLength={30}
          onChange={(e) => {
            setCode(e.target.value.trim().toUpperCase());
            apply("");
            setBill(priceOrder(subtotal));
          }}
        />
      </label>
      <div className="summary">
        <span>Items</span>
        <b>{money(subtotal)}</b>
      </div>
      {applied && (
        <div className="summary">
          <span>{applied}</span>
          <b>−{money(bill.discount)}</b>
        </div>
      )}
      <div className="summary">
        <span>Delivery</span>
        <b>{bill.fee ? money(bill.fee) : "Free"}</b>
      </div>
      <div className="summary total">
        <b>Grand total</b>
        <b>{money(bill.total)}</b>
      </div>
      <p>{deliveryText}</p>
      <label>
        Payment method
        <select name="paymentMethod">
          <option value="upi">UPI · Scan QR after placing order</option>
          <option value="cod">Cash on delivery</option>
          {gateway && <option value="razorpay">Razorpay</option>}
        </select>
      </label>
      {whatsapp && (
        <label className="tick">
          <input name="whatsapp" type="checkbox" />
          Send order updates on WhatsApp
        </label>
      )}
      <p>
        {returnsText}{" "}
        <a href="/policies" target="_blank">
          Shop policies
        </a>
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        disabled={busy || !serviceable(config, pin)}
        className="primary wide"
      >
        {busy
          ? "Please wait…"
          : code !== applied
            ? "Apply coupon"
            : "Place order · " + money(bill.total)}
      </button>
    </form>
  );
}
