"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useCloset } from "@/components/closet";
import { OutfitGrid } from "@/components/outfit-board";
import { CategoryFilter, check, DeleteButton, ItemGrid, ItemPhoto, Missing, useAction } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { itemName, KINDS, type Category, type Kind, type Wardrobe } from "@/lib/types";

export default function Page() {
  return <Suspense><WardrobePage /></Suspense>;
}

function WardrobePage() {
  const { id } = useParams<{ id: string }>();
  const { wardrobes } = useCloset();
  const [removing, setRemoving] = useState(false);
  const wardrobe = wardrobes.find((w) => w.id === id);
  if (!wardrobe) return removing ? null : <Missing what="wardrobe" href="/wardrobes" label="See my wardrobes" />;
  return <Details key={id} wardrobe={wardrobe} onRemove={() => setRemoving(true)} />;
}

function Details({ wardrobe, onRemove }: { wardrobe: Wardrobe; onRemove: () => void }) {
  const { items, outfits, refresh } = useCloset();
  const router = useRouter();
  const [choosing, setChoosing] = useState(useSearchParams().has("choose"));
  const [editing, setEditing] = useState(false);
  const removal = useAction();
  const mine = items.filter((i) => wardrobe.itemIds.includes(i.id));
  const theirs = outfits.filter((o) => o.wardrobe_id === wardrobe.id);

  if (choosing) return <Choose wardrobe={wardrobe} onDone={() => { setChoosing(false); router.replace(`/wardrobes/${wardrobe.id}`); }} />;
  return (
    <>
      <div className={`stack tight ${wardrobe.kind}`}>
        <span className="tag">{KINDS.find((k) => k.id === wardrobe.kind)!.label}</span>
        <h1>{wardrobe.name}</h1>
      </div>
      {editing && <Rename wardrobe={wardrobe} onDone={() => setEditing(false)} />}
      <div className="row">
        {mine.length > 0 && <Link className="button primary" href={`/outfits/new?wardrobe=${wardrobe.id}`}>Make an outfit</Link>}
        <button className={mine.length ? "" : "primary"} onClick={() => setChoosing(true)}>Choose clothes</button>
        {!editing && <button className="plain" onClick={() => setEditing(true)}>Rename</button>}
      </div>
      {mine.length ? <ItemGrid items={mine} /> : <p>There are no clothes in this wardrobe yet.</p>}
      {theirs.length > 0 && (
        <section className="stack">
          <h2>Outfits</h2>
          <OutfitGrid outfits={theirs} />
        </section>
      )}
      <div>
        <DeleteButton what="wardrobe" busy={removal.busy} onDelete={() => removal.run(async () => {
          check(await supabase().from("wardrobes").delete().eq("id", wardrobe.id), "The wardrobe was not deleted. Try again.");
          onRemove();
          await refresh();
          router.replace("/wardrobes");
        })} />
        <p className="small quiet">Deleting a wardrobe keeps its clothes and outfits.</p>
        {removal.error && <p className="error" role="alert">{removal.error}</p>}
      </div>
    </>
  );
}

function Rename({ wardrobe, onDone }: { wardrobe: Wardrobe; onDone: () => void }) {
  const { refresh } = useCloset();
  const [kind, setKind] = useState<Kind>(wardrobe.kind);
  const { busy, error, run } = useAction();
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (!name) return;
    void run(async () => {
      check(await supabase().from("wardrobes").update({ name, kind }).eq("id", wardrobe.id), "The change was not saved. Try again.");
      await refresh();
      onDone();
    });
  }
  return (
    <form className="panel stack" onSubmit={save}>
      <label className="stack">Name
        <input name="name" defaultValue={wardrobe.name} maxLength={60} required />
      </label>
      <label className="stack">Group by
        <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="primary" disabled={busy}>Save</button>
        <button type="button" className="plain" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function Choose({ wardrobe, onDone }: { wardrobe: Wardrobe; onDone: () => void }) {
  const { items, refresh } = useCloset();
  const [chosen, setChosen] = useState(() => new Set(wardrobe.itemIds));
  const [category, setCategory] = useState<Category | null>(null);
  const { busy, error, run } = useAction();

  const toggle = (id: string) =>
    setChosen((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const save = () =>
    run(async () => {
      const added = [...chosen].filter((id) => !wardrobe.itemIds.includes(id));
      const removed = wardrobe.itemIds.filter((id) => !chosen.has(id));
      const links = () => supabase().from("wardrobe_items");
      const message = "Your choices were not saved. Try again.";
      if (added.length) {
        check(await links().upsert(added.map((item_id) => ({ wardrobe_id: wardrobe.id, item_id })), { ignoreDuplicates: true }), message);
      }
      // In groups, because a very long list of ids does not fit in one request address.
      for (let i = 0; i < removed.length; i += 100) {
        check(await links().delete().eq("wardrobe_id", wardrobe.id).in("item_id", removed.slice(i, i + 100)), message);
      }
      await refresh();
      onDone();
    });

  if (!items.length) {
    return (
      <div className="empty">
        <h1>{wardrobe.name} is ready</h1>
        <p>Add some clothes, then come back to put them in this wardrobe.</p>
        <Link className="button primary" href="/add">Add clothes</Link>
      </div>
    );
  }
  return (
    <>
      <div className="stack tight">
        <h1>Clothes for {wardrobe.name}</h1>
        <p className="quiet">Tap each item that belongs here.</p>
      </div>
      <div className="row">
        <button className="primary" disabled={busy} onClick={save}>Save {chosen.size} {chosen.size === 1 ? "item" : "items"}</button>
        <button className="plain" onClick={onDone}>Cancel</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <CategoryFilter items={items} value={category} onChange={setCategory} />
      <ul className="grid">
        {items.filter((i) => !category || i.category === category).map((item) => (
          <li key={item.id}>
            <button className="piece" aria-pressed={chosen.has(item.id)} onClick={() => toggle(item.id)}>
              <ItemPhoto item={item} />
              {itemName(item)}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
