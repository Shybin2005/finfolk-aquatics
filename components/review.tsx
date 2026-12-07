"use client";
import { useState } from "react";
import type { Order } from "../lib/order-metrics";
export default function Review({ order }: { order: Order }) {
  const [note, setNote] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(form),
          rating: Number(form.get("rating")),
          id: order.id,
        }),
      });
      setNote(r.ok ? "Review published." : "Could not publish review.");
    } catch {
      setNote("Please retry.");
    }
  }
  return (
    <details>
      <summary>Review your purchase</summary>
      <form className="entryForm" onSubmit={submit}>
        <label>
          Product
          <select name="product">
            {order.items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Rating
          <select name="rating">
            {[5, 4, 3, 2, 1].map((v) => (
              <option key={v} value={v}>
                {v} / 5
              </option>
            ))}
          </select>
        </label>
        <label>
          Public review
          <textarea maxLength={500} required name="comment" />
        </label>
        <button className="secondary">Save review</button>
        <p>{note}</p>
      </form>
    </details>
  );
}
