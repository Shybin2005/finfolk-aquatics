import { getUser, isManager } from "./account-auth";
export { isManager } from "./account-auth";
export function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function authorize(manager = false) {
  const user = await getUser();
  if (!user)
    return { error: json({ error: "Sign in to continue." }, 401) } as const;
  if (manager && !isManager(user))
    return { error: json({ error: "Manager access required." }, 403) } as const;
  return { user } as const;
}
export function validWrite(req: Request) {
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const external = new URL(origin);
    return (
      ["http:", "https:"].includes(external.protocol) &&
      (origin === new URL(req.url).origin ||
        external.host === req.headers.get("host"))
    );
  } catch {
    return false;
  }
}
