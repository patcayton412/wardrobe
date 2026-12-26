"use client";
import { useEffect, useState } from "react";
import { useCloset } from "@/components/closet";
import { check, useAction } from "@/components/ui";
import { supabase } from "@/lib/supabase";

export default function Account() {
  const { user } = useCloset();
  const [used, setUsed] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();

  useEffect(() => {
    // The limit counts calendar months in UTC, as the database does.
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    void supabase()
      .from("photo_edits").select("id", { count: "exact", head: true })
      .neq("status", "failed").gte("created_at", start)
      .then(({ count }) => setUsed(count));
  }, []);

  function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password"));
    setSaved(false);
    void run(async () => {
      check(await supabase().auth.updateUser({ password }), "The password was not changed. Choose a different one, or sign out and in and try again.");
      form.reset();
      setSaved(true);
    });
  }

  return (
    <>
      <div className="stack tight">
        <h1>Account</h1>
        <p>{user.email}</p>
        {used !== null && <p className="quiet">Flat pictures made this month: {used}</p>}
      </div>
      <form className="panel stack" onSubmit={changePassword}>
        <h2>Change password</h2>
        <input type="hidden" name="username" autoComplete="username" value={user.email} readOnly />
        <label className="stack">New password
          <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p role="status">Your password is changed.</p>}
        <button disabled={busy}>Save password</button>
      </form>
      <button onClick={() => supabase().auth.signOut({ scope: "local" })}>Sign out</button>
    </>
  );
}
