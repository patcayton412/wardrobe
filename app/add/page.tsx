"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useCloset } from "@/components/closet";
import { addItem, preparePhoto, requestFlat } from "@/lib/photos";
import { CATEGORIES, type Category } from "@/lib/types";

type Draft = {
  key: string;
  photo: Blob;
  preview: string;
  name: string;
  category: Category | "";
  /** Set once the item is saved. */
  itemId?: string;
  status?: string;
  error?: string;
};

export default function Page() {
  return <Suspense><Add /></Suspense>;
}

function Add() {
  const asked = useSearchParams().get("type");
  const startType = CATEGORIES.find((c) => c.id === asked)?.id ?? "";
  const { user, refresh } = useCloset();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [flat, setFlat] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const change = (key: string, values: Partial<Draft>) =>
    setDrafts((all) => all.map((d) => (d.key === key ? { ...d, ...values } : d)));

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    setMessage("");
    for (const file of files) {
      try {
        const photo = await preparePhoto(file);
        const preview = URL.createObjectURL(photo);
        previews.current.push(preview);
        setDrafts((all) => [...all, { key: crypto.randomUUID(), photo, preview, name: "", category: drafts.length ? "" : startType }]);
      } catch (e) {
        setMessage(`${file.name}: ${(e as Error).message}`);
      }
    }
  }

  async function save() {
    const waiting = drafts.filter((d) => !d.itemId);
    if (waiting.some((d) => !d.category)) {
      setMessage("Choose a type for each item first.");
      return;
    }
    setMessage("");
    setBusy(true);
    for (const d of waiting) {
      change(d.key, { status: "Saving…", error: undefined });
      try {
        const itemId = await addItem(user.id, d.photo, d.category as Category, d.name);
        change(d.key, { itemId, status: flat ? "Making the flat picture. This can take a minute." : "Saved" });
        if (flat) {
          try {
            await requestFlat(itemId);
            change(d.key, { status: "Saved with a flat picture" });
          } catch (e) {
            change(d.key, { status: "Saved with your own photo", error: (e as Error).message });
          }
        }
      } catch (e) {
        change(d.key, { status: undefined, error: (e as Error).message });
      }
    }
    await refresh();
    setBusy(false);
  }

  const waiting = drafts.filter((d) => !d.itemId).length;
  return (
    <>
      <div className="stack tight">
        <h1>Add clothes</h1>
        <p className="quiet">Use one photo per item. Daylight and a plain background give the best color.</p>
      </div>
      <label className={`button file ${drafts.length ? "" : "primary"}`}>
        {drafts.length ? "Choose more photos" : "Take or choose photos"}
        <input type="file" accept="image/*" multiple disabled={busy} onChange={choose} />
      </label>
      {drafts.length > 0 && (
        <ul className="stack">
          {drafts.map((d) => (
            <li key={d.key} className="panel adding">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="frame"><img src={d.preview} alt="Your photo" /></span>
              {d.itemId ? (
                <div className="stack tight">
                  <strong>{d.name || CATEGORIES.find((c) => c.id === d.category)?.label}</strong>
                  <span role="status">{d.status}</span>
                  {d.error && <span className="error small">{d.error}</span>}
                  <Link href={`/items/${d.itemId}`}>Open item</Link>
                </div>
              ) : (
                <div className="stack">
                  <label className="stack">Type
                    <select value={d.category} disabled={busy}
                      onChange={(e) => change(d.key, { category: e.target.value as Category })}>
                      <option value="" disabled>Choose…</option>
                      {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </label>
                  <label className="stack">Name (optional)
                    <input value={d.name} maxLength={80} disabled={busy}
                      onChange={(e) => change(d.key, { name: e.target.value })} />
                  </label>
                  {d.status && <span role="status">{d.status}</span>}
                  {d.error && <span className="error small">{d.error}</span>}
                  {!busy && (
                    <button className="plain" style={{ justifySelf: "start" }}
                      onClick={() => setDrafts((all) => all.filter((x) => x.key !== d.key))}>
                      Remove photo
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {message && <p className="error" role="alert">{message}</p>}
      {waiting > 0 && (
        <div className="stack">
          <label className="check">
            <input type="checkbox" checked={flat} disabled={busy} onChange={(e) => setFlat(e.target.checked)} />
            Make flat pictures now
          </label>
          <button className="primary" disabled={busy} onClick={save}>
            {busy ? "Working. Keep this page open." : `Add ${waiting} ${waiting === 1 ? "item" : "items"}`}
          </button>
        </div>
      )}
      {drafts.length > 0 && !waiting && !busy && (
        <Link className="button primary" href="/">See my clothes</Link>
      )}
    </>
  );
}
