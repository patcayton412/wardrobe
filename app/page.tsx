"use client";
import Link from "next/link";
import { useState } from "react";
import { useCloset } from "@/components/closet";
import { CategoryFilter, ItemGrid } from "@/components/ui";
import type { Category } from "@/lib/types";

export default function Clothes() {
  const { items } = useCloset();
  const [category, setCategory] = useState<Category | null>(null);
  if (!items.length) {
    return (
      <div className="empty">
        <h1>Start with one item</h1>
        <p>Lay it on a bed or the floor, or put it on a hanger, and take a photo. The app turns the photo into a flat, evenly lit picture.</p>
        <Link className="button primary" href="/add">Add clothes</Link>
      </div>
    );
  }
  return (
    <>
      <div className="row between">
        <h1>Clothes</h1>
        <span className="quiet">{items.length} {items.length === 1 ? "item" : "items"}</span>
      </div>
      <CategoryFilter items={items} value={category} onChange={setCategory} />
      <ItemGrid items={category ? items.filter((i) => i.category === category) : items} />
    </>
  );
}
