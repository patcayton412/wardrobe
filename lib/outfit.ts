import type { Category, Item } from "./types.ts";

/** One place in an outfit. A locked slot keeps its piece when the outfit is shuffled. */
export type Slot = { category: Category; itemId: string; locked: boolean };
type Piece = Pick<Item, "id" | "category">;

const START: Category[] = ["top", "bottom", "shoes"];

/** Pieces of one category that no other slot is already using. */
function choices(pool: Piece[], slots: Slot[], index: number) {
  const taken = new Set(slots.filter((_, i) => i !== index).map((s) => s.itemId));
  return pool.filter((p) => p.category === slots[index].category && !taken.has(p.id));
}

export function firstFree(pool: Piece[], slots: Slot[], category: Category) {
  return pool.find((p) => p.category === category && !slots.some((s) => s.itemId === p.id));
}

export function addSlot(pool: Piece[], slots: Slot[], category: Category): Slot[] {
  const piece = firstFree(pool, slots, category);
  return piece ? [...slots, { category, itemId: piece.id, locked: false }] : slots;
}

/** A top, a bottom and shoes where there are any; otherwise a dress and shoes; otherwise anything. */
export function startingSlots(pool: Piece[]): Slot[] {
  const has = (c: Category) => pool.some((p) => p.category === c);
  let wanted = START.filter(has);
  if (has("dress") && !(has("top") && has("bottom"))) {
    wanted = has("shoes") ? ["dress", "shoes"] : ["dress"];
  }
  if (!wanted.length && pool.length) wanted = [pool[0].category];
  return wanted.reduce<Slot[]>((slots, c) => addSlot(pool, slots, c), []);
}

/** Basic pieces the person has not added any of yet, to show as blank places in the outfit. */
export function blankPlaces(items: Piece[], slots: Slot[]): Category[] {
  const wearsDress = slots.some((s) => s.category === "dress");
  return START.filter(
    (c) => !items.some((i) => i.category === c) && !(wearsDress && (c === "top" || c === "bottom")),
  );
}

/** Moves one slot to the next (1) or previous (-1) piece, going round at the ends. */
export function step(pool: Piece[], slots: Slot[], index: number, by: 1 | -1): Slot[] {
  const options = choices(pool, slots, index);
  if (!options.length) return slots;
  const at = options.findIndex((p) => p.id === slots[index].itemId);
  const next = at < 0 ? 0 : (at + by + options.length) % options.length;
  return slots.map((s, i) => (i === index ? { ...s, itemId: options[next].id } : s));
}

export function canStep(pool: Piece[], slots: Slot[], index: number) {
  return choices(pool, slots, index).some((p) => p.id !== slots[index].itemId);
}

/** Picks a new piece for every unlocked slot, avoiding the current one when there is a choice. */
export function shuffle(pool: Piece[], slots: Slot[], random = Math.random): Slot[] {
  let next = slots;
  slots.forEach((slot, i) => {
    if (slot.locked) return;
    const options = choices(pool, next, i);
    const others = options.filter((p) => p.id !== slot.itemId);
    const from = others.length ? others : options;
    if (!from.length) return;
    const pick = from[Math.floor(random() * from.length)];
    next = next.map((s, j) => (j === i ? { ...s, itemId: pick.id } : s));
  });
  return next;
}

/** After switching wardrobes: swap out pieces that are not in the new one, or drop the slot. */
export function fitToPool(pool: Piece[], slots: Slot[]): Slot[] {
  const inPool = (s: Slot) => pool.some((p) => p.id === s.itemId);
  const kept = slots.filter(inPool);
  const result: Slot[] = [];
  for (const slot of slots) {
    if (inPool(slot)) {
      result.push(slot);
      continue;
    }
    const piece = firstFree(pool, [...kept, ...result], slot.category);
    if (piece) result.push({ ...slot, itemId: piece.id, locked: false });
  }
  return result.length ? result : startingSlots(pool);
}
