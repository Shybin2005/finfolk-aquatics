import { createTransport } from "nodemailer";
import { randomBytes } from "node:crypto";
import { getDb } from "../db";
import { mailTokens } from "../db/schema";
import { digest } from "./account-auth";

const gmail = () => ({
  user: process.env.GMAIL_USER?.trim() || "",
  pass: process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "") || "",
});

export function configIssue() {
  const { user, pass } = gmail();
  if (!process.env.SHOP_URL?.trim().startsWith("https://")) return "SHOP_URL";
  if (user || pass) {
    if (!/^[a-z0-9.]+@gmail\.com$/i.test(user)) return "GMAIL_USER";
    if (!/^[a-z0-9]{16}$/i.test(pass)) return "GMAIL_APP_PASSWORD";
    return "";
  }
  if (!process.env.MAIL_FROM?.trim()) return "MAIL_FROM";
  return process.env.RESEND_API_KEY?.trim() ? "" : "RESEND_API_KEY";
}
export const enabled = () => !configIssue();

export class MailFailure extends Error {}

export async function mail(user: { id: string; email: string }, kind: "verify" | "reset") {
  // Log only fixed labels and the provider's numeric HTTP status.
  function fail(code: string): never {
    console.error("[Finfolk mail]", kind, code);
    throw new MailFailure(code);
  }
  const issue = configIssue();
  if (issue) return fail(issue);
  const { user: sender, pass } = gmail();
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!sender) {
    if (!key || !/^re_[!-~]+$/.test(key) || /["']/.test(key)) fail("KEY_FORMAT");
    if (!from || !from.includes("@") || /[\r\n]/.test(from)) fail("SENDER_FORMAT");
  }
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
  const subject = "Finfolk Aquatics | " + action;
  const text = action + " within 30 minutes. Open this link to choose a password.\n\n" +
    url.href + "\n\nIf you did not request this, ignore this email.";
  if (sender) {
    const transport = createTransport({
      host: "smtp.gmail.com", port: 465, secure: true,
      auth: { user: sender, pass },
      tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
      connectionTimeout: 7000, greetingTimeout: 6000, socketTimeout: 10000,
      disableUrlAccess: true, disableFileAccess: true,
    });
    try {
      const result = await transport.sendMail({
        from: { name: "Finfolk Aquatics", address: sender },
        to: [{ name: "", address: user.email }], subject, text,
      });
      if (!result.accepted?.length) return fail("SMTP_REJECTED");
      console.info("[Finfolk mail]", kind, "GMAIL_ACCEPTED");
      return;
    } catch (error) {
      if (error instanceof MailFailure) throw error;
      const e = error as { code?: string; responseCode?: number };
      const category = ["EAUTH", "ETIMEDOUT", "ECONNECTION", "EDNS", "ESOCKET",
        "ETLS", "EENVELOPE", "EMESSAGE"].find(v => v === e?.code) || "FAILED";
      const status = Number.isInteger(e?.responseCode) ? "_" + e.responseCode : "";
      return fail("SMTP_" + category + status);
    } finally {
      transport.close();
    }
  }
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
        from, to: [user.email], subject, text,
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
