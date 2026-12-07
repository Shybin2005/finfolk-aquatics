"use client";
import { useState } from "react";
import { metrics, money, type Order } from "../lib/order-metrics";

export default function Analytics({
  orders,
  expenses,
}: {
  expenses: { date: string; paise: number }[];
  orders: Order[];
}) {
  const [period, setPeriod] = useState(30);
  const m = metrics(orders, period);
  const peak = Math.max(1, ...m.trend.map(([, value]) => value));
  const now = Date.now() + 19800000,
    today = new Date(now).toISOString().slice(0, 10),
    start = new Date(now - (period - 1) * 86400000).toISOString().slice(0, 10);
  const overhead =
    expenses
      .filter((e) => e.date <= today && (!period || e.date >= start))
      .reduce((n, e) => n + e.paise, 0) / 100;
  const cards = [
    [
      "After expenses",
      m.net === null ? "Incomplete" : money(m.net - overhead),
      money(overhead) + " operating expenses",
    ],
    ["Delivered sales", money(m.sales), m.count + " delivered orders"],
    [
      "Order profit",
      m.net === null ? "Incomplete" : money(m.net),
      m.margin == null
        ? "Margin unavailable"
        : m.margin.toFixed(1) + "% margin",
    ],
    [
      "Recorded costs",
      money(m.costs),
      m.count - m.missing + " of " + m.count + " orders costed",
    ],
    [
      "Average order",
      m.count ? money(m.sales / m.count) : "—",
      m.units + " units sold",
    ],
    [
      "Payments received",
      money(m.received),
      money(m.sales - m.received) + " outstanding",
    ],
  ];
  return (
    <section className="report">
      <div className="reportHead">
        <p>Based on delivery dates in India (IST)</p>
        <div className="chips">
          {[
            [1, "Today"],
            [7, "7 days"],
            [30, "30 days"],
            [0, "All time"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={period === value}
              onClick={() => setPeriod(Number(value))}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="metrics">
        {cards.map(([title, value, hint]) => (
          <div className="metric" key={title}>
            <span>{title}</span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </div>
      {m.missing > 0 && (
        <p className="costNote">
          {m.missing} delivered{" "}
          {m.missing === 1 ? "order needs" : "orders need"} costs before profit
          can be calculated.{" "}
          <a href="/manager?filter=costs">Enter order costs</a>
        </p>
      )}
      <p className="reportHelp">
        Order profit equals delivered sales minus product, packing, delivery and
        other recorded order costs. After expenses also deducts the operating
        expenses entered for this period. Taxes are not calculated. Payment
        totals cover these same deliveries.
      </p>
      {!m.count ? (
        <div className="empty orderCard">
          <h3>No deliveries in this period</h3>
          <p>Mark an accepted order as delivered to include it here.</p>
          <a className="secondary" href="/manager">
            View orders
          </a>
        </div>
      ) : (
        <div className="reportsGrid">
          <section className="orderCard">
            <h2>Sales by {period ? "day" : "month"}</h2>
            <div className="bars">
              {m.trend.map(([stamp, amount]) => (
                <div key={stamp}>
                  <div className="summary">
                    <span>
                      {new Date(
                        stamp + (period ? "T00:00:00Z" : "-01T00:00:00Z"),
                      ).toLocaleDateString("en-IN", {
                        month: "short",
                        year: "numeric",
                        day: period ? "numeric" : undefined,
                        timeZone: "UTC",
                      })}
                    </span>
                    <b>{money(amount)}</b>
                  </div>
                  <div className="track">
                    <div style={{ width: (amount / peak) * 100 + "%" }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section className="orderCard">
            <h2>Top products</h2>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Units</th>
                  <th>Before discounts</th>
                </tr>
              </thead>
              <tbody>
                {m.ranking.map((row, i) => (
                  <tr key={i}>
                    <td>{row.name}</td>
                    <td>{row.units}</td>
                    <td>{money(row.sales)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </section>
  );
}
