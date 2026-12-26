import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const configured = Boolean(url && key);
export const BUCKET = "clothes";

let client: SupabaseClient | undefined;

/** The browser's connection. The database rules limit it to the signed-in person's own rows. */
export function supabase() {
  if (!url || !key) throw new Error("Supabase is not set up yet.");
  return (client ??= createClient(url, key));
}
