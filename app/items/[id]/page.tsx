"use client";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useCloset } from "@/components/closet";
import { check, DeleteButton, Missing, useAction } from "@/components/ui";
import { deleteItem, requestFlat } from "@/lib/photos";
import { BUCKET, supabase } from "@/lib/supabase";
import { CATEGORIES, itemName, type Category, type Item } from "@/lib/types";

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const { items } = useCloset();
  const [removing, setRemoving] = useState(false);
  const item = items.find((i) => i.id === id);
  if (!item) return removing ? null : <Missing what="item" href="/" label="See my clothes" />;
  return <Details key={id} item={item} onRemove={() => setRemoving(true)} />;
}

type Version = { path: string; label: string; url?: string | null };

function Details({ item, onRemove }: { item: Item; onRemove: () => void }) {
  const { wardrobes, photo, refresh } = useCloset();
  const router = useRouter();
  const [versions, setVersions] = useState<Version[]>([]);
  const [note, setNote] = useState("");
  const [name, setName] = useState(item.name);
  const picture = useAction();
  const details = useAction();
  const removal = useAction();

  const loadVersions = useCallback(async () => {
    const { data } = await supabase()
      .from("photo_edits").select("path").eq("item_id", item.id).eq("status", "done").order("created_at");
    const list: Version[] = [
      { path: item.original_path, label: "Your photo" },
      ...(data ?? []).map((edit, i) => ({ path: edit.path as string, label: `Flat ${i + 1}` })),
    ];
    const links = await supabase().storage.from(BUCKET).createSignedUrls(list.map((v) => v.path), 12 * 60 * 60);
    setVersions(list.map((v, i) => ({ ...v, url: links.data?.[i]?.signedUrl })));
  }, [item.id, item.original_path]);
  useEffect(() => void loadVersions(), [loadVersions]);

  const update = async (values: Partial<Item>) => {
    check(await supabase().from("items").update(values).eq("id", item.id), "The change was not saved. Try again.");
    await refresh();
  };
  const makeFlat = () =>
    picture.run(async () => {
      await requestFlat(item.id, note);
      setNote("");
      await Promise.all([refresh(), loadVersions()]);
    });
  const setIn = (wardrobeId: string, on: boolean) =>
    details.run(async () => {
      const links = supabase().from("wardrobe_items");
      check(
        on
          ? await links.insert({ wardrobe_id: wardrobeId, item_id: item.id })
          : await links.delete().eq("wardrobe_id", wardrobeId).eq("item_id", item.id),
        "The change was not saved. Try again.",
      );
      await refresh();
    });

  const hasFlat = versions.length > 1;
  return (
    <>
      <h1>{itemName(item)}</h1>
      <div className="split">
        <section className={`stack sticky ${picture.busy ? "busy" : ""}`} aria-label="Pictures">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="frame"><img src={photo(item.display_path)} alt={itemName(item)} /></span>
          {hasFlat && (
            <div className="versions" role="group" aria-label="Picture to show">
              {versions.map((v) => (
                <button key={v.path} aria-pressed={v.path === item.display_path} disabled={picture.busy}
                  onClick={() => picture.run(() => update({ display_path: v.path }))}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span className="frame"><img src={v.url ?? undefined} alt="" /></span>
                  {v.label}
                </button>
              ))}
            </div>
          )}
        </section>
        <div className="stack" style={{ gap: "1.5rem" }}>
          <section className="panel stack">
            <h2>{hasFlat ? "Not quite right?" : "Make a flat picture"}</h2>
            <p>
              {hasFlat
                ? "Make another version, then pick the one you like. AI can change small details such as logos and exact color, so compare it with your photo."
                : "The app lays the item flat in even light. Your own photo is kept."}
            </p>
            <label className="stack">What should it get right? (optional)
              <input value={note} maxLength={300} placeholder="The stripes are navy, not black"
                onChange={(e) => setNote(e.target.value)} disabled={picture.busy} />
            </label>
            {picture.error && <p className="error" role="alert">{picture.error}</p>}
            <button className="primary" disabled={picture.busy} onClick={makeFlat}>
              {picture.busy ? "Working. This can take a minute." : hasFlat ? "Try again" : "Make flat picture"}
            </button>
          </section>
          <section className="stack">
            <h2>Details</h2>
            <form className="stack" onSubmit={(e) => { e.preventDefault(); void details.run(() => update({ name: name.trim() })); }}>
              <label className="stack">Name
                <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              </label>
              {name.trim() !== item.name && <button disabled={details.busy}>Save name</button>}
            </form>
            <label className="stack">Type
              <select value={item.category} disabled={details.busy}
                onChange={(e) => details.run(() => update({ category: e.target.value as Category }))}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
            {wardrobes.length > 0 && (
              <fieldset>
                <legend>Wardrobes</legend>
                {wardrobes.map((w) => (
                  <label key={w.id} className="check">
                    <input type="checkbox" checked={w.itemIds.includes(item.id)} disabled={details.busy}
                      onChange={(e) => setIn(w.id, e.target.checked)} />
                    {w.name}
                  </label>
                ))}
              </fieldset>
            )}
            {details.error && <p className="error" role="alert">{details.error}</p>}
          </section>
          <div>
            <DeleteButton what="item" busy={removal.busy} onDelete={() => removal.run(async () => {
              await deleteItem(item);
              onRemove();
              await refresh();
              router.replace("/");
            })} />
            {removal.error && <p className="error" role="alert">{removal.error}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
