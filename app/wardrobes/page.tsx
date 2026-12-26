"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCloset } from "@/components/closet";
import { check, useAction } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { KINDS, type Kind } from "@/lib/types";

export default function Wardrobes() {
  const { wardrobes, items, photo, refresh } = useCloset();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("feeling");
  const { busy, error, run } = useAction();
  const showForm = open || !wardrobes.length;

  function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (!name) return;
    void run(async () => {
      const result = await supabase().from("wardrobes").insert({ name, kind }).select("id").single();
      check(result, "The wardrobe was not saved. Try again.");
      await refresh();
      router.push(`/wardrobes/${result.data!.id}?choose=1`);
    });
  }

  return (
    <>
      <div className="row between">
        <h1>Wardrobes</h1>
        {!showForm && <button className="primary" onClick={() => setOpen(true)}>New wardrobe</button>}
      </div>
      {showForm && (
        <form className="panel stack" onSubmit={create}>
          {!wardrobes.length && <p>A wardrobe is a group of clothes for a feeling or a season. One item can be in several wardrobes.</p>}
          <fieldset>
            <legend>Group by</legend>
            <div className="row">
              {KINDS.map((k) => (
                <button type="button" key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>
              ))}
            </div>
          </fieldset>
          <label className="stack">Name
            <input name="name" maxLength={60} required placeholder={KINDS.find((k) => k.id === kind)!.example} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="primary" disabled={busy}>Create wardrobe</button>
            {wardrobes.length > 0 && <button type="button" className="plain" onClick={() => setOpen(false)}>Cancel</button>}
          </div>
        </form>
      )}
      <ul className="rail">
        {wardrobes.map((w) => {
          const mine = items.filter((i) => w.itemIds.includes(i.id));
          return (
            <li key={w.id}>
              <Link className={`hung ${w.kind}`} href={`/wardrobes/${w.id}`}>
                <span className="tag">{KINDS.find((k) => k.id === w.kind)!.label}</span>
                <h2>{w.name}</h2>
                {mine.length > 0 && (
                  <span className="thumbs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {mine.slice(0, 4).map((i) => <img key={i.id} src={photo(i.display_path)} alt="" />)}
                  </span>
                )}
                <span className="quiet small">{mine.length} {mine.length === 1 ? "item" : "items"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
