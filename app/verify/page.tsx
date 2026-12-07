"use client";
import { useState } from "react";
export default function Verify() {
  const [note, set] = useState("");
  return (
    <main style={{ maxWidth: 500, margin: "12vh auto", padding: 24 }}>
      <h2>Confirm your account</h2>
      <form
        className="entryForm"
        onSubmit={async (e) => {
          e.preventDefault();
          const password = new FormData(e.currentTarget).get("password");
          try {
            const res = await fetch("/api/verification", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ password, token: location.hash.slice(1) }),
            });
            if (res.ok) location.replace("/");
            else set("Link expired or invalid. Request a new link.");
          } catch {
            set("Please try again.");
          }
        }}
      >
        <label>
          Choose a password of at least 12 characters
          <input
            required
            name="password"
            type="password"
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
          />
        </label>
        <button className="primary">Save password and return to sign in</button>
        <p role="alert">{note}</p>
        <a href="/">Back to sign in</a>
      </form>
    </main>
  );
}
