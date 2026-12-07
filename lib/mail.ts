import { randomBytes } from "node:crypto";
import { getDb } from "../db";
import { mailTokens } from "../db/schema";
import { digest } from "./account-auth";
export const enabled = () =>
  !!(
    process.env.SHOP_URL?.startsWith("https://") &&
    process.env.MAIL_FROM &&
    process.env.RESEND_API_KEY
  );
export async function mail(user: { id: string; email: string }, kind: string) {
  const token = randomBytes(32).toString("hex");
  await getDb()
    .insert(mailTokens)
    .values({
      token: digest(token),
      owner: user.id,
      kind,
      expires: Date.now() + 1800000,
    });
  const url = new URL("/verify", process.env.SHOP_URL);
  url.hash = token;
  const action =
    kind === "reset"
      ? "Reset your password"
      : "Verify your email and confirm your password";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [user.email],
      subject: "Finfolk Aquatics | " + action,
      text:
        action +
        " within 30 minutes. Open " +
        url.href +
        " and choose a password. If you did not request this, ignore this email.",
    }),
  });
  if (!response.ok) throw Error("Email delivery failed");
}
