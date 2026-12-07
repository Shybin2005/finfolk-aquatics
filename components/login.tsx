"use client";
import { useState } from "react";
import { Eye, EyeOff, FishSymbol, Waves } from "lucide-react";
export default function Login({ setupKey = false }: { setupKey?: boolean }) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [visible, setVisible] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          ...Object.fromEntries(new FormData(e.currentTarget)),
        }),
      });
      const data = (await res.json()) as {
        next: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) throw Error(data.error || "Try again.");
      if (data.message) {
        setError(data.message);
        setBusy(false);
        return;
      }
      window.location.assign(data.next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
      setBusy(false);
    }
  }
  return (
    <div className="entry">
      <section className="entryArt">
        <div className="logo">
          <FishSymbol />
          Finfolk<span>AQUATICS</span>
        </div>
        <div className="entryHeadline">
          <div className="kicker">
            <Waves /> FINFOLK AQUATICS
          </div>
          <h1>
            A world
            <br />
            <em>beneath.</em>
          </h1>
          <p>Live fish, aquatic plants and aquarium essentials.</p>
        </div>
      </section>
      <main className="entryPanel">
        <div className="loginBox">
          <div className="kicker">
            <span /> YOUR ACCOUNT
          </div>
          <h2>
            {mode === "reset"
              ? "Reset password"
              : mode === "signin"
                ? "Welcome back."
                : "Create an account."}
          </h2>
          <p>
            {mode === "reset"
              ? "Enter your account email."
              : mode === "signin"
                ? "Sign in to Finfolk Aquatics."
                : "Use your email and choose a password to get started."}
          </p>
          <form onSubmit={submit} key={mode}>
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                maxLength={254}
              />
            </label>
            {mode !== "reset" && (
              <label>
                Password
                <span className="passField">
                  <input
                    type={visible ? "text" : "password"}
                    name="password"
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    minLength={mode === "signup" ? 12 : 1}
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>
            )}
            {mode === "signup" && <small>Use at least 12 characters.</small>}
            {mode === "signup" && setupKey && (
              <details>
                <summary>Manager setup</summary>
                <label>
                  Private setup key
                  <input type="password" name="setupKey" autoComplete="off" />
                </label>
              </details>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary wide" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "reset"
                  ? "Send reset link"
                  : mode === "signin"
                    ? "Sign in"
                    : "Create account"}
            </button>
          </form>
          {mode === "signin" && (
            <div className="switchAuth">
              <button
                onClick={() => {
                  setMode("reset");
                  setError("");
                }}
              >
                Forgot password?
              </button>
            </div>
          )}
          <div className="switchAuth">
            {mode === "signin" ? "New to Finfolk?" : "Already have an account?"}{" "}
            <button
              disabled={busy}
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError("");
                setVisible(false);
              }}
            >
              {mode === "signin" ? "Create account" : "Sign in"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
