import { readFileSync } from "node:fs";
export async function seed(client) {
  const rows = JSON.parse(readFileSync("lib/starter.json", "utf8"));
  await client.batch(
    rows.map(
      ({ id, name, category, section, unit, detail, price, care }, i) => ({
        sql: "INSERT OR IGNORE INTO products (id,name,category,section,unit,detail,price,image,created,created_by,care) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        args: [
          id,
          name,
          category,
          section,
          unit,
          detail,
          price,
          "/aquatic/" + id + ".webp",
          rows.length - i,
          "starter",
          JSON.stringify(care || {}),
        ],
      }),
    ),
    "write",
  );
}
