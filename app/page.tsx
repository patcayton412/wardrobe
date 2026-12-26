"use client";
import { useState } from "react";
import { useCloset } from "@/components/closet";
import { CategoryFilter, ItemGrid } from "@/components/ui";
import { CATEGORIES, type Category } from "@/lib/types";

export default function Clothes() {
  const { items } = useCloset();
  const [category, setCategory] = useState<Category | null>(null);
  const blanks = CATEGORIES.map((c) => c.id).filter((c) => !items.some((i) => i.category === c));
  return (
    <>
      <div className="row between">
        <h1>Clothes</h1>
        {items.length > 0 && <span className="quiet">{items.length} {items.length === 1 ? "item" : "items"}</span>}
      </div>
      {!items.length && <p>Each blank spot fills in when you add a photo. Tap one to start.</p>}
      <CategoryFilter items={items} value={category} onChange={setCategory} />
      <ItemGrid items={category ? items.filter((i) => i.category === category) : items} blanks={category ? [] : blanks} />
    </>
  );
}
