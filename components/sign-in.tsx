"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

export function SignIn() {
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      if (joining) {
        const response = await fetch("/api/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, code: form.get("code") }),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error ?? "The account could not be made. Try again.");
        }
      }
      const { error } = await supabase().auth.signInWithPassword({ email, password });
      if (error) {
        throw new Error(
          error.code === "invalid_credentials"
            ? "That email and password do not match an account."
            : "You could not be signed in. Check your connection and try again.",
        );
      }
    } catch (e) {
      setError(e instanceof TypeError ? "There is no connection. Try again." : (e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="welcome">
      <div className="stack tight">
        <h1>Wardrobe</h1>
        <p className="quiet">Your clothes, sorted and ready to mix and match.</p>
      </div>
      <form className="stack" onSubmit={submit}>
        <label className="stack">Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label className="stack">Password
          <input name="password" type="password" minLength={joining ? 8 : undefined} required
            autoComplete={joining ? "new-password" : "current-password"} />
          {joining && <span className="small quiet">At least 8 characters</span>}
        </label>
        {joining && (
          <label className="stack">Invite code
            <input name="code" autoComplete="off" autoCapitalize="none" required />
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "One moment…" : joining ? "Create account" : "Sign in"}
        </button>
        <button type="button" className="plain" onClick={() => { setJoining(!joining); setError(""); }}>
          {joining ? "I already have an account" : "I have an invite code"}
        </button>
      </form>
    </main>
  );
}
