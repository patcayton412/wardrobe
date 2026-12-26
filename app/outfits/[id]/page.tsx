"use client";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useCloset } from "@/components/closet";
import { Board } from "@/components/outfit-board";
import { BlankTile, check, DeleteButton, ItemPhoto, Missing, useAction } from "@/components/ui";
import { addSlot, blankPlaces, canStep, firstFree, fitToPool, shuffle, startingSlots, step, type Slot } from "@/lib/outfit";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, itemName, type Category, type Item, type Outfit } from "@/lib/types";

export default function Page() {
  return <Suspense><OutfitPage /></Suspense>;
}

/** /outfits/new makes an outfit. /outfits/<id> opens a saved one. */
function OutfitPage() {
  const { id } = useParams<{ id: string }>();
  const { outfits } = useCloset();
  const [removing, setRemoving] = useState(false);
  const outfit = outfits.find((o) => o.id === id);
  if (id !== "new" && !outfit) return removing ? null : <Missing what="outfit" href="/outfits" label="See my outfits" />;
  return <Mixer key={id} outfit={outfit} onRemove={() => setRemoving(true)} />;
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

function Mixer({ outfit, onRemove }: { outfit?: Outfit; onRemove: () => void }) {
  const { items, wardrobes, refresh } = useCloset();
  const router = useRouter();
  const asked = useSearchParams().get("wardrobe");
  const [wardrobeId, setWardrobeId] = useState(
    outfit ? (outfit.wardrobe_id ?? "") : wardrobes.some((w) => w.id === asked) ? asked! : "",
  );
  const poolOf = (id: string): Item[] => {
    const wardrobe = wardrobes.find((w) => w.id === id);
    return wardrobe ? items.filter((i) => wardrobe.itemIds.includes(i.id)) : items;
  };
  const pool = poolOf(wardrobeId);
  const [slots, setSlots] = useState<Slot[]>(() =>
    outfit
      ? outfit.itemIds.flatMap((id) => {
          const item = items.find((i) => i.id === id);
          return item ? [{ category: item.category, itemId: id, locked: false }] : [];
        })
      : startingSlots(pool),
  );
  const [name, setName] = useState(outfit?.name ?? "");
  const blanks = blankPlaces(items, slots);
  const saving = useAction();
  const removal = useAction();

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    void saving.run(async () => {
      if (!name.trim()) throw new Error("Give the outfit a name first.");
      check(
        await supabase().rpc("save_outfit", {
          p_id: outfit?.id ?? null, p_name: name.trim(), p_wardrobe_id: wardrobeId || null,
          p_item_ids: slots.map((s) => s.itemId),
        }),
        "The outfit was not saved. Try again.",
      );
      await refresh();
      router.push("/outfits");
    });
  };

  return (
    <>
      <div className="row between">
        <h1>{outfit ? outfit.name : "Mix and match"}</h1>
        <button disabled={!slots.some((s, i) => !s.locked && canStep(pool, slots, i))}
          onClick={() => setSlots(shuffle(pool, slots))}>
          Shuffle
        </button>
      </div>
      <div className="split">
        <div className="stack">
          {slots.length + blanks.length > 0 ? (
            <Board<Slot | { category: Category }> pieces={[...slots, ...blanks.map((category) => ({ category }))]} render={(slot, index) => {
              if (!("itemId" in slot)) return <li key={slot.category}><BlankTile category={slot.category} /></li>;
              const item = items.find((i) => i.id === slot.itemId);
              if (!item) return null;
              const label = itemName(item);
              const movable = canStep(pool, slots, index);
              return (
                <li key={index} className="slot">
                  <ItemPhoto item={item} alt={label} />
                  <div className="controls" role="group" aria-label={label}>
                    <button aria-label={`Previous, instead of ${label}`} disabled={!movable}
                      onClick={() => setSlots(step(pool, slots, index, -1))}><Icon d="m15 5-7 7 7 7" /></button>
                    <button aria-label={`Keep ${label} when shuffling`} aria-pressed={slot.locked}
                      onClick={() => setSlots(slots.map((s, i) => (i === index ? { ...s, locked: !s.locked } : s)))}>
                      <Icon d={slot.locked ? "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3" : "M6 11h12v9H6zM8.500 11V7a3.500 3.500 0 0 1 6.800-1.200"} />
                    </button>
                    <button aria-label={`Take off ${label}`}
                      onClick={() => setSlots(slots.filter((_, i) => i !== index))}><Icon d="M6 6l12 12M18 6 6 18" /></button>
                    <button aria-label={`Next, instead of ${label}`} disabled={!movable}
                      onClick={() => setSlots(step(pool, slots, index, 1))}><Icon d="m9 5 7 7-7 7" /></button>
                  </div>
                </li>
              );
            }} />
          ) : (
            <p className="panel">{pool.length ? "Add a piece to start." : "This wardrobe is empty. Choose another one."}</p>
          )}
        </div>
        <div className="stack" style={{ gap: "1.5rem" }}>
          {pool.length > 0 && <fieldset>
            <legend>Add a piece</legend>
            <div className="row">
              {CATEGORIES.filter((c) => pool.some((i) => i.category === c.id)).map((c) => (
                <button key={c.id} disabled={!firstFree(pool, slots, c.id)}
                  onClick={() => setSlots(addSlot(pool, slots, c.id))}>{c.label}</button>
              ))}
            </div>
          </fieldset>}
          {wardrobes.length > 0 && (
            <label className="stack">Choose from
              <select value={wardrobeId} onChange={(e) => {
                setWardrobeId(e.target.value);
                setSlots(fitToPool(poolOf(e.target.value), slots));
              }}>
                <option value="">All my clothes</option>
                {wardrobes.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </label>
          )}
          <form className="stack" onSubmit={save}>
            <label className="stack">Outfit name
              <input value={name} maxLength={60} placeholder="Sunday lunch" onChange={(e) => setName(e.target.value)} />
            </label>
            {saving.error && <p className="error" role="alert">{saving.error}</p>}
            <button className="primary" disabled={saving.busy || !slots.length}>Save outfit</button>
          </form>
          {outfit && (
            <div>
              <DeleteButton what="outfit" busy={removal.busy} onDelete={() => removal.run(async () => {
                check(await supabase().from("outfits").delete().eq("id", outfit.id), "The outfit was not deleted. Try again.");
                onRemove();
                await refresh();
                router.replace("/outfits");
              })} />
              {removal.error && <p className="error" role="alert">{removal.error}</p>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
