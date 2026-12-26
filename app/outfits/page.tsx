"use client";
import Link from "next/link";
import { useCloset } from "@/components/closet";
import { OutfitGrid } from "@/components/outfit-board";

export default function Outfits() {
  const { outfits, items } = useCloset();
  if (!outfits.length) {
    return (
      <div className="empty">
        <h1>No outfits yet</h1>
        <p>{items.length ? "Flip through your clothes piece by piece, or shuffle them, and save what works." : "Add a few clothes first, then mix and match them here."}</p>
        {items.length
          ? <Link className="button primary" href="/outfits/new">Make an outfit</Link>
          : <Link className="button primary" href="/add">Add clothes</Link>}
      </div>
    );
  }
  return (
    <>
      <div className="row between">
        <h1>Outfits</h1>
        <Link className="button primary" href="/outfits/new">Make an outfit</Link>
      </div>
      <OutfitGrid outfits={outfits} />
    </>
  );
}
