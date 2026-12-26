"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ADD_LABEL, CATEGORIES, itemName, type Category, type Item } from "@/lib/types";
import { useCloset } from "./closet";

export function ItemPhoto({ item, alt = "" }: { item: Item; alt?: string }) {
  const { photo } = useCloset();
  const url = photo(item.display_path);
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="frame">{url && <img src={url} alt={alt} loading="lazy" />}</span>;
}

/** An empty place for a type of clothing. It opens the Add page with that type chosen. */
export function BlankTile({ category }: { category: Category }) {
  return (
    <Link className="piece blank" href={`/add?type=${category}`}>
      <span className="frame"><span aria-hidden="true">+</span></span>
      {ADD_LABEL[category]}
    </Link>
  );
}

export function ItemGrid({ items, blanks = [] }: { items: Item[]; blanks?: Category[] }) {
  return (
    <ul className="grid">
      {items.map((item) => (
        <li key={item.id}>
          <Link className="piece" href={`/items/${item.id}`}>
            <ItemPhoto item={item} />
            {itemName(item)}
          </Link>
        </li>
      ))}
      {blanks.map((category) => <li key={category}><BlankTile category={category} /></li>)}
    </ul>
  );
}

/** "All" plus each category that has at least one item. */
export function CategoryFilter({ items, value, onChange }: {
  items: Item[]; value: Category | null; onChange: (c: Category | null) => void;
}) {
  const present = CATEGORIES.filter((c) => items.some((i) => i.category === c.id));
  if (present.length < 2) return null;
  return (
    <div className="chips" role="group" aria-label="Show">
      <button aria-pressed={!value} onClick={() => onChange(null)}>All</button>
      {present.map((c) => (
        <button key={c.id} aria-pressed={value === c.id} onClick={() => onChange(c.id)}>{c.plural}</button>
      ))}
    </div>
  );
}

/** Runs one action at a time and keeps its error message. */
export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<unknown>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

/** Turns a failed database request into an error the person can read. */
export function check(result: { error: unknown }, message: string) {
  if (result.error) {
    console.error(result.error);
    throw new Error(message);
  }
}

export function DeleteButton({ what, busy, onDelete }: { what: string; busy: boolean; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button className="plain danger" onClick={() => setAsking(true)}>Delete {what}</button>;
  return (
    <div className="row" role="group" aria-label={`Delete ${what}`}>
      <span>This cannot be undone.</span>
      <button className="danger" disabled={busy} onClick={onDelete}>Delete {what}</button>
      <button className="plain" onClick={() => setAsking(false)}>Keep it</button>
    </div>
  );
}

export function Missing({ what, href, label }: { what: string; href: string; label: string }) {
  return (
    <div className="empty">
      <h1>This {what} is not here</h1>
      <p>It may have been deleted, or it may belong to another account.</p>
      <Link className="button" href={href}>{label}</Link>
    </div>
  );
}
