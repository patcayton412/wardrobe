"use client";
import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { BUCKET, configured, supabase } from "@/lib/supabase";
import type { Item, Outfit, Wardrobe } from "@/lib/types";

type Closet = {
  user: User;
  items: Item[];
  wardrobes: Wardrobe[];
  outfits: Outfit[];
  /** Temporary private link for a photo path. */
  photo: (path: string) => string | undefined;
  /** Loads everything again after a change. */
  refresh: () => Promise<void>;
};
type State = { user: User | null | undefined; closet: Closet | null; error: string; retry: () => void };

const LINK_SECONDS = 12 * 60 * 60;
const Context = createContext<State | null>(null);

/** Reads a whole table. Supabase returns at most 1,000 rows per request. */
async function all<T>(table: string, columns: string, order: string[]): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    let query = supabase().from(table).select(columns);
    for (const column of order) query = query.order(column, { ascending: column !== "created_at" });
    const { data, error } = await query.range(rows.length, rows.length + 999);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

async function load() {
  const [items, wardrobes, wardrobeItems, outfits, outfitItems] = await Promise.all([
    all<Item>("items", "id, name, category, original_path, display_path, created_at", ["created_at", "id"]),
    all<Omit<Wardrobe, "itemIds">>("wardrobes", "id, name, kind", ["name", "id"]),
    all<{ wardrobe_id: string; item_id: string }>("wardrobe_items", "wardrobe_id, item_id", ["wardrobe_id", "item_id"]),
    all<Omit<Outfit, "itemIds">>("outfits", "id, name, wardrobe_id, created_at", ["created_at", "id"]),
    all<{ outfit_id: string; item_id: string }>("outfit_items", "outfit_id, item_id, position", ["outfit_id", "position"]),
  ]);
  const links: Record<string, string> = {};
  const paths = items.map((i) => i.display_path);
  for (let i = 0; i < paths.length; i += 500) {
    const { data, error } = await supabase()
      .storage.from(BUCKET).createSignedUrls(paths.slice(i, i + 500), LINK_SECONDS);
    if (error) throw error;
    for (const link of data) if (link.path && link.signedUrl) links[link.path] = link.signedUrl;
  }
  return {
    loadedAt: Date.now(),
    items,
    links,
    wardrobes: wardrobes.map((w) => ({
      ...w, itemIds: wardrobeItems.filter((x) => x.wardrobe_id === w.id).map((x) => x.item_id),
    })),
    outfits: outfits.map((o) => ({
      ...o, itemIds: outfitItems.filter((x) => x.outfit_id === o.id).map((x) => x.item_id),
    })),
  };
}

export function ClosetProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(configured ? undefined : null);
  const [data, setData] = useState<(Awaited<ReturnType<typeof load>> & { userId: string }) | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!configured) return;
    const { data: listener } = supabase().auth.onAuthStateChange((_event, session) =>
      // Keep the same object when only the sign-in token was renewed.
      setUser((old) => (old && old.id === session?.user.id ? old : (session?.user ?? null))),
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  const userId = user?.id;
  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const next = await load();
      setData({ ...next, userId });
      setError("");
    } catch (e) {
      console.error(e);
      setError("Your clothes could not be loaded. Check your connection and try again.");
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Photo links expire, so renew them when someone returns to a page left open for hours.
  const loadedAt = data?.loadedAt;
  useEffect(() => {
    const check = () => {
      if (!document.hidden && loadedAt && Date.now() - loadedAt > (LINK_SECONDS * 1000) / 2) void refresh();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [loadedAt, refresh]);

  const closet = useMemo<Closet | null>(
    () =>
      user && data?.userId === user.id
        ? { user, items: data.items, wardrobes: data.wardrobes, outfits: data.outfits, photo: (p) => data.links[p], refresh }
        : null,
    [user, data, refresh],
  );
  return <Context value={{ user, closet, error, retry: refresh }}>{children}</Context>;
}

export function useClosetState() {
  return useContext(Context)!;
}

/** For pages inside the signed-in part of the app, where the closet is always loaded. */
export function useCloset() {
  return useContext(Context)!.closet!;
}
