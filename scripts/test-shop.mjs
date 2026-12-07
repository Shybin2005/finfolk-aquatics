import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const dir = mkdtempSync(join(tmpdir(), "finfolk-test-"));
const url = "file:" + join(dir, "test.db"),
  setupKey = randomUUID(),
  email = "manager@example.test";
const env = {
  ...process.env,
  TURSO_DATABASE_URL: url,
  TURSO_AUTH_TOKEN: "",
  FINFOLK_MANAGER_EMAIL: email,
  FINFOLK_MANAGER_SETUP_KEY: setupKey,
  NETLIFY: "",
  RESEND_API_KEY: "",
  GMAIL_USER: "",
  GMAIL_APP_PASSWORD: "",
  WA_ACCESS_TOKEN: "",
  RAZORPAY_KEY_ID: "",
  NODE_ENV: "production",
};
execFileSync(process.execPath, ["scripts/migrate.mjs"], { env });
const db = createClient({ url }),
  port = String(31000 + Math.floor(Math.random() * 12000)),
  base = "http://127.0.0.1:" + port;
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", port, "-H", "127.0.0.1"],
  { env, stdio: "inherit" },
);
try {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  async function req(
    path,
    cookie = "",
    body,
    status = 200,
    method = body ? "POST" : "GET",
  ) {
    const res = await fetch(base + path, {
      headers: { cookie, "content-type": "application/json" },
      method,
      body: JSON.stringify(body),
      redirect: "manual",
    });
    if (res.status !== status)
      throw Error(
        path +
          " expected " +
          status +
          " got " +
          res.status +
          " " +
          (await res.text()).slice(0, 200),
      );
    return res;
  }
  async function register(email) {
    const res = await req("/api/auth", "", {
      mode: "signup",
      email,
      password: randomUUID(),
      setupKey,
    });
    return res.headers.get("set-cookie").split(";")[0];
  }
  const m = await register(email),
    c = await register("shopper@example.test"),
    other = await register("other@example.test");
  await req("/api/manager/orders", "", undefined, 401);
  await req("/api/manager/export", c, undefined, 403);
  await req("/api/manager/business", m, {
    action: "shop",
    pins: "560001",
    contact: "Test",
    privacy: "Test",
    delivery: "Test",
    terms: "Test",
    guarantee: "Test",
  });
  await req("/api/manager/business", m, {
    action: "coupon",
    code: "SAVE",
    percent: 10,
    until: "2099-12-01",
  });
  for (const p of [
    "/manager",
    "/manager/business",
    "/manager/inventory",
    "/manager/analytics",
    "/shop",
    "/account",
    "/policies",
  ])
    await req(p, m);
  let order;
  for (const price of [2999, 3000, 3200, 2800]) {
    await req(
      "/api/manager/products",
      m,
      {
        name: "Test " + price,
        price,
        unit: "each",
        category: "Equipment",
        detail: "Test item",
        stock: 1,
        low: 0,
      },
      201,
    );
    const product = (
      await db.execute({
        sql: "select id from products where name=?",
        args: ["Test " + price],
      })
    ).rows[0].id;
    order = {
      id: randomUUID(),
      name: "QA",
      phone: "9999999999",
      address: "Sample test street",
      pin: "560001",
      items: [{ id: product, qty: 1 }],
      paymentMethod: "upi",
    };
    const quote = async (coupon = "") =>
      await (
        await req("/api/orders", c, { ...order, quote: true, coupon })
      ).json();
    const amount = await quote();
    assert.equal(amount.fee, price >= 3000 ? 0 : 200);
    assert.equal(amount.total, price + amount.fee);
    console.log(price, amount);
    if (price === 3200)
      assert.deepEqual(await quote("SAVE"), {
        fee: 200,
        discount: 320,
        total: 3080,
      });
  }
  const id = order.id,
    product = order.items[0].id;
  const patch = (action, status = 200, extra = {}) =>
    req("/api/manager/orders", m, { id, action, ...extra }, status, "PATCH");
  await req("/api/orders", c, { ...order, pin: "560002", expected: 3000 }, 400);
  await req("/api/orders", c, { ...order, expected: 2800 }, 409);
  order.expected = 3000;
  await req("/api/orders", c, order, 201);
  await req("/api/orders", c, order, 201);
  await req("/api/orders", c, { ...order, id: randomUUID() }, 409);
  await patch("accept", 409);
  await patch("paid", 409);
  await req("/api/billing", other, { id, reference: "TEST12345678" }, 409);
  await req("/api/billing", c, { id, reference: "TEST12345678" });
  await patch("accept", 409);
  await patch("paid");
  await patch("accept");
  await patch("deliver");
  await patch("cancel", 409, { reason: "Test" });
  await req("/api/review", c, {
    id,
    product,
    rating: 5,
    comment: "Test review",
  });
  await req("/api/receipt?id=" + id, other, undefined, 404);
  const pdf = Buffer.from(
    await (await req("/api/receipt?id=" + id, c)).arrayBuffer(),
  );
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
  const book = Buffer.from(
    await (await req("/api/manager/export", m)).arrayBuffer(),
  );
  assert.ok(unzipSync(book)["xl/worksheets/sheet3.xml"]);
  const second = (
    await db.execute("select id from products where name='Test 3000'")
  ).rows[0].id;
  const next = { ...order, id: randomUUID(), items: [{ id: second, qty: 1 }] };
  await req("/api/orders", c, next, 201);
  await req("/api/billing", c, { id: next.id, reference: "TEST12345678" }, 409);
  await req(
    "/api/account/orders",
    c,
    { id: next.id, action: "request" },
    200,
    "PATCH",
  );
  await patch("cancel", 200, { id: next.id, reason: "Customer request" });
  await patch("cancel", 409, { id: next.id, reason: "Duplicate" });
  assert.equal(
    (
      await db.execute({
        sql: "select stock from products where id=?",
        args: [second],
      })
    ).rows[0].stock,
    1,
  );
  console.log(
    "PASS — roles, shop pages, quotes, discount, PIN, stock, payment, delivery, reviews, PDF, Excel and cancellation.",
  );
} finally {
  child.kill();
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
