import assert from "node:assert/strict";
import { test } from "node:test";
import { addSlot, blankPlaces, canStep, fitToPool, shuffle, startingSlots, step } from "../lib/outfit.ts";
import type { Category } from "../lib/types.ts";

const piece = (id: string, category: Category) => ({ id, category });
const pool = [
  piece("t1", "top"), piece("t2", "top"), piece("t3", "top"),
  piece("b1", "bottom"), piece("s1", "shoes"), piece("s2", "shoes"), piece("a1", "accessory"),
];
const ids = (slots: { itemId: string }[]) => slots.map((s) => s.itemId);

test("starts with a top, a bottom and shoes", () => {
  assert.deepEqual(ids(startingSlots(pool)), ["t1", "b1", "s1"]);
});

test("starts with a dress when there is no full top and bottom", () => {
  assert.deepEqual(ids(startingSlots([piece("d1", "dress"), piece("t1", "top"), piece("s1", "shoes")])), ["d1", "s1"]);
  assert.deepEqual(ids(startingSlots([piece("a1", "accessory")])), ["a1"]);
  assert.deepEqual(startingSlots([]), []);
});

test("steps forward and back and goes round at the ends", () => {
  const slots = startingSlots(pool);
  assert.deepEqual(ids(step(pool, slots, 0, 1)), ["t2", "b1", "s1"]);
  assert.deepEqual(ids(step(pool, slots, 0, -1)), ["t3", "b1", "s1"]);
  assert.equal(canStep(pool, slots, 1), false);
});

test("never uses one item twice when two slots share a category", () => {
  const slots = addSlot(pool, startingSlots(pool), "top");
  assert.deepEqual(ids(slots), ["t1", "b1", "s1", "t2"]);
  assert.deepEqual(ids(step(pool, slots, 0, 1)), ["t3", "b1", "s1", "t2"]);
  for (let i = 0; i < 200; i++) {
    const mixed = ids(shuffle(pool, slots));
    assert.equal(new Set(mixed).size, mixed.length);
  }
});

test("shuffle keeps locked pieces and changes the others when it can", () => {
  const slots = startingSlots(pool).map((s, i) => ({ ...s, locked: i === 0 }));
  for (let i = 0; i < 50; i++) assert.deepEqual(ids(shuffle(pool, slots)), ["t1", "b1", "s2"]);
});

test("switching wardrobe keeps shared pieces and replaces or drops the rest", () => {
  const slots = addSlot(pool, startingSlots(pool), "accessory");
  const winter = [piece("t1", "top"), piece("b9", "bottom"), piece("s2", "shoes")];
  assert.deepEqual(ids(fitToPool(winter, slots)), ["t1", "b9", "s2"]);
});

test("blank places are the basics the person has none of, minus what a dress covers", () => {
  assert.deepEqual(blankPlaces([], []), ["top", "bottom", "shoes"]);
  assert.deepEqual(blankPlaces(pool, []), []);
  const dress = [piece("d1", "dress")];
  assert.deepEqual(blankPlaces(dress, startingSlots(dress)), ["shoes"]);
});
