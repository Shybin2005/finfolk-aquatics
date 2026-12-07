import { randomBytes } from "node:crypto";
import { getDb } from "../db";
import { mailTokens } from "../db/schema";
import { digest } from "./account-auth";

export const enabled = () =>
  !!(process.env.SHOP_URL?.trim().startsWith("https://") &&
    process.env.MAIL_FROM?.trim() && process.env.RESEND_API_KEY?.trim());

export class MailFailure extends Error {}

export async function mail(user: { id: string; email: string }, kind: "verify" | "reset") {
  // Log only fixed labels and the provider's numeric HTTP status.
  function fail(code: string): never {
    console.error("[Finfolk mail]", kind, code);
    throw new MailFailure(code);
  }
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!key || !/^re_[!-~]+$/.test(key) || /["']/.test(key)) fail("KEY_FORMAT");
  if (!from || !from.includes("@") || /[\r\n]/.test(from)) fail("SENDER_FORMAT");
  let url: URL;
  try {
    const base = new URL(process.env.SHOP_URL?.trim() || "");
    if (base.protocol !== "https:" || base.username || base.password) throw Error();
    url = new URL("/verify", base);
  } catch {
    return fail("SHOP_URL");
  }
  const token = randomBytes(32).toString("hex");
  try {
    await getDb().insert(mailTokens).values({
      token: digest(token), owner: user.id, kind, expires: Date.now() + 1800000,
    });
  } catch {
    return fail("TOKEN_STORE");
  }
  url.hash = token;
  const action = kind === "reset" ? "Reset your password" :
    "Verify your email and confirm your password";
  const signal = AbortSignal.timeout(10000);
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal, redirect: "error", cache: "no-store",
      headers: {
        Authorization: "Bearer " + key,
        "User-Agent": "Finfolk-Aquatics/1.1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from, to: [user.email], subject: "Finfolk Aquatics | " + action,
        text: action + " within 30 minutes. Open " + url.href +
          " and choose a password. If you did not request this, ignore this email.",
      }),
    });
  } catch {
    return fail(signal.aborted ? "TIMEOUT" : "NETWORK");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const reason = ["missing_api_key", "invalid_api_key", "restricted_api_key",
      "suspended_api_key", "validation_error", "rate_limit_exceeded", "invalid_from_address",
      "invalid_access", "application_error", "security_error", "invalid_parameter",
      "daily_quota_exceeded", "monthly_quota_exceeded"].find(n => n === data?.name);
    return fail("RESEND_" + response.status + (reason ? "_" + reason : ""));
  }
  if (typeof data?.id !== "string" || !data.id) return fail("UNEXPECTED_RESPONSE");
  console.info("[Finfolk mail]", kind, "ACCEPTED");
}
