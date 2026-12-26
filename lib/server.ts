import "server-only";
import { createClient } from "@supabase/supabase-js";

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Full access, bypassing the database rules. Only for the two API routes. */
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  return url && secret ? createClient(url, secret, options) : null;
}

/** Acts as the person who sent the request, so the database rules still apply. */
export function clientFor(token: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { ...options, global: { headers: { Authorization: `Bearer ${token}` } } },
  );
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });
