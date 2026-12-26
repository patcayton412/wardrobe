"use client";
import Link from "next/link";
import type { Category, Item, Outfit } from "@/lib/types";
import { useCloset } from "./closet";
import { ItemPhoto } from "./ui";

const BODY: Category[] = ["dress", "top", "bottom", "shoes"];

/** Lays pieces out as they are worn: body pieces from top to bottom, extras beside them. */
export function Board<T extends { category: Category }>({ pieces, mini, render }: {
  pieces: T[]; mini?: boolean; render: (piece: T, index: number) => React.ReactNode;
}) {
  const indexed = pieces.map((piece, index) => ({ piece, index }));
  const body = indexed
    .filter((x) => BODY.includes(x.piece.category))
    .sort((a, b) => BODY.indexOf(a.piece.category) - BODY.indexOf(b.piece.category));
  const extras = indexed.filter((x) => !BODY.includes(x.piece.category));
  const column = (list: typeof indexed, className?: string) =>
    list.length > 0 && <ul className={className}>{list.map((x) => render(x.piece, x.index))}</ul>;
  return (
    <div className={`board ${mini ? "mini" : ""} ${body.length && extras.length ? "" : "single"}`}>
      {column(body)}
      {column(extras, "extras")}
    </div>
  );
}

export function OutfitGrid({ outfits }: { outfits: Outfit[] }) {
  const { items } = useCloset();
  return (
    <ul className="outfits">
      {outfits.map((outfit) => (
        <li key={outfit.id}>
          <Link className="piece" href={`/outfits/${outfit.id}`}>
            <Board mini
              pieces={outfit.itemIds.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => Boolean(i))}
              render={(item) => <li key={item.id}><ItemPhoto item={item} /></li>} />
            {outfit.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
