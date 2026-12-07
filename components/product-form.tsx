"use client";
import { useState } from "react";
import type { getCatalog } from "../lib/store";
import { emptyCare } from "../lib/config";
type Catalog = Awaited<ReturnType<typeof getCatalog>>;
export default function ProductForm({ catalog = [] }: { catalog?: Catalog }) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [edit, setEdit] = useState<Catalog[number]>(),
    [category, setCategory] = useState("Freshwater");
  const guide = edit?.care || emptyCare;
  function choose(p?: Catalog[number]) {
    setEdit(p);
    setCategory(p?.category || "Freshwater");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function save(data: object) {
    const res = await fetch("/api/manager/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (!res.ok) throw Error(result.error);
    location.reload();
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const fd = new FormData(e.currentTarget),
        file = fd.get("photo") as File;
      fd.delete("photo");
      if (file.size) {
        const r = await fetch("/api/manager/media", {
          method: "POST",
          body: file,
          headers: { "Content-Type": file.type },
        });
        const info = await r.json();
        if (!r.ok) throw Error(info.error);
        fd.set("image", info.url);
      }
      await save({
        ...Object.fromEntries(fd),
        id: edit?.id,
        version: edit?.version,
        price: Number(fd.get("price")),
        stock: Number(fd.get("stock")),
        low: Number(fd.get("low")),
        beginner: fd.has("beginner"),
      });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const form = (
    <aside className="entryForm">
      <h2>{edit ? "Edit product" : "Add a product"}</h2>
      <form key={edit?.id || "add"} onSubmit={submit}>
        <label>
          Product name
          <input
            name="name"
            defaultValue={edit?.name}
            maxLength={120}
            required
          />
        </label>
        <label>
          Category
          <select
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {[
              "Freshwater",
              "Marine",
              "Plants",
              "Equipment",
              "Food",
              "Accessories",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Description
          <input
            name="detail"
            defaultValue={edit?.detail}
            maxLength={120}
            required
          />
        </label>
        <div className="formPair">
          <label>
            Price (₹)
            <input
              type="number"
              name="price"
              min="1"
              defaultValue={edit?.price}
              max="1000000"
              required
            />
          </label>
          <label>
            Sold per
            <input
              name="unit"
              defaultValue={edit?.unit}
              placeholder="Pair, jar…"
              maxLength={120}
              required
            />
          </label>
        </div>
        <div className="formPair">
          <label>
            Available stock
            <input
              type="number"
              name="stock"
              min="0"
              defaultValue={edit?.stock ?? 0}
              required
            />
          </label>
          <label>
            Low stock alert
            <input
              type="number"
              name="low"
              min="0"
              defaultValue={edit?.low ?? 3}
              required
            />
          </label>
        </div>
        <label>
          Photo (JPG, PNG or WebP)
          <input
            type="file"
            name="photo"
            accept="image/png,image/webp,image/jpeg"
          />
        </label>
        <label>
          Or image link
          <input
            name="image"
            defaultValue={edit?.image}
            placeholder="https://…"
          />
        </label>
        {["Freshwater", "Marine"].includes(category) && (
          <details>
            <summary>Fish care, size and age</summary>
            {Object.entries({
              size: "Current size",
              age: "Age",
              tank: "Recommended tank",
              temperature: "Temperature",
              compatibility: "Tank mates",
              care: "Care instructions",
            }).map(([k, title]) => (
              <label key={k}>
                {title}
                <input
                  name={k}
                  maxLength={500}
                  defaultValue={String(guide[k as keyof typeof guide])}
                />
              </label>
            ))}
            <label className="tick">
              <input
                type="checkbox"
                name="beginner"
                defaultChecked={guide.beginner}
              />{" "}
              Beginner friendly
            </label>
          </details>
        )}
        <button className="primary wide" disabled={busy}>
          {edit ? "Save changes" : "Add to shop"}
        </button>
        {edit && (
          <button
            type="button"
            className="secondary wide"
            onClick={() => choose()}
          >
            Cancel edit
          </button>
        )}
        <p role="alert">{message}</p>
      </form>
    </aside>
  );
  if (!catalog.length) return form;
  return (
    <div className="deskLayout">
      <section>
        <h2>Products · {catalog.length}</h2>
        <p className="costNote">
          {catalog.filter((p) => p.stock <= p.low).length} products low or out
          of stock
        </p>
        {catalog.map((p) => (
          <div className="orderCard stockRow" key={p.id}>
            <img src={p.image} alt="" />
            <div>
              <strong>{p.name}</strong>
              <p>
                {p.unit} · ₹{p.price}
              </p>
              <span className={p.stock <= p.low ? "warn" : ""}>
                {p.stock === 0
                  ? "Out of stock"
                  : p.stock +
                    " available" +
                    (p.stock <= p.low ? " · Low stock" : "")}
              </span>
            </div>
            <button className="secondary" onClick={() => choose(p)}>
              Edit
            </button>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Remove " +
                      p.name +
                      " from the shop? Previous orders will keep their item details.",
                  )
                )
                  save({
                    id: p.id,
                    action: "delete",
                    version: p.version,
                  }).catch((e) => alert(e.message));
              }}
            >
              Delete
            </button>
          </div>
        ))}
      </section>
      {form}
    </div>
  );
}
