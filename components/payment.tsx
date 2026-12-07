"use client";
import { useState } from "react";
import { money } from "../lib/order-metrics";
export default function Payment({
  id,
  total,
  method,
}: {
  id: string;
  total: number;
  method: string;
}) {
  const [note, message] = useState(""),
    [sent, done] = useState(false),
    [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          reference: new FormData(event.currentTarget).get("reference"),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      done(true);
    } catch (e) {
      message(e instanceof Error ? e.message : "Check My orders.");
    } finally {
      setBusy(false);
    }
  }
  async function gateway() {
    setBusy(true);
    try {
      const res = await fetch("/api/razorpay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      await new Promise<void>((resolve, reject) => {
        script.onload = () => resolve();
        script.onerror = () => reject(Error("Checkout unavailable."));
        document.head.append(script);
      });
      const Gateway = (
        window as unknown as {
          Razorpay: new (options: object) => { open: () => void };
        }
      ).Razorpay;
      new Gateway({
        key: data.key,
        order_id: data.orderId,
        name: "Finfolk Aquatics",
        amount: data.amount,
        currency: "INR",
        handler: () => {
          location.assign("/account");
        },
      }).open();
    } catch (e) {
      message(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  if (sent)
    return (
      <p role="status">
        Reference submitted. The shop will verify receipt before accepting your
        order.
      </p>
    );
  if (method === "razorpay")
    return (
      <>
        <button disabled={busy} className="primary wide" onClick={gateway}>
          Pay {money(total)} with Razorpay
        </button>
        <p>{note}</p>
      </>
    );
  return (
    <div className="payBox">
      <div className="kicker">UPI · SCAN &amp; PAY</div>
      <h3>Pay {money(total)}</h3>
      <div className="qrFrame">
        <img src="/finfolk-upi.webp" alt="Scan to pay Shybin Maniyath by UPI" />
      </div>
      <strong>SHYBIN MANIYATH</strong>
      <p>9778150597@superyes</p>
      <a href="/finfolk-upi.webp" download="Finfolk-UPI.webp">
        Save QR for your UPI app
      </a>
      <p>
        Enter {money(total)} in your app. If you already paid, submit the
        reference below.
      </p>
      <form onSubmit={submit}>
        <label>
          UPI transaction reference
          <input
            required
            name="reference"
            pattern="[A-Za-z0-9]{8,40}"
            placeholder="UTR or transaction ID"
            autoComplete="off"
          />
        </label>
        <button disabled={busy} className="primary wide">
          Submit payment reference
        </button>
      </form>
      <p role="alert">{note}</p>
    </div>
  );
}
