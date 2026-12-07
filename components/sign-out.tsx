"use client";
import { useState } from "react";
export default function SignOut() {
  const [error, setError] = useState(false);
  async function logout() {
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "signout" }),
      });
      if (!res.ok) throw Error();
      location.replace("/");
    } catch {
      setError(true);
    }
  }
  return (
    <button onClick={logout}>{error ? "Retry sign out" : "Sign out"}</button>
  );
}
