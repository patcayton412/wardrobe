// Checks that people cannot reach each other's clothes, against a TEST Supabase project that has
// supabase/schema.sql installed. It creates three accounts and deletes them again.
// Run: node --env-file=.env.local tests/privacy.mjs
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_SECRET_KEY: secret } = process.env;
const options = { auth: { persistSession: false } };
const admin = createClient(url, secret, options);
const made = [];

async function person(member) {
  const email = `${randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password: "test-password-1", email_confirm: true, app_metadata: member ? { member: true } : {},
  });
  assert.ifError(error);
  made.push(data.user.id);
  const db = createClient(url, key, options);
  assert.ifError((await db.auth.signInWithPassword({ email, password: "test-password-1" })).error);
  return { id: data.user.id, db };
}
const newItem = (userId, id = randomUUID()) => ({
  id, category: "top", original_path: `${userId}/${id}/original.jpg`, display_path: `${userId}/${id}/original.jpg`,
});
const refused = async (what, request) => {
  const { data, error } = await request;
  assert.ok(error || !data || data.length === 0, `${what} should be refused`);
  console.log("ok", what);
};
const photo = new Blob([new Uint8Array(10)], { type: "image/jpeg" });

try {
  const [ana, ben, outsider] = await Promise.all([person(true), person(true), person(false)]);
  const visitor = createClient(url, key, options);
  const item = newItem(ana.id);
  const benItem = newItem(ben.id);
  assert.ifError((await ana.db.storage.from("clothes").upload(item.original_path, photo)).error);
  assert.ifError((await ana.db.from("items").insert(item)).error);
  assert.ifError((await ben.db.from("items").insert(benItem)).error);
  const wardrobe = await ana.db.from("wardrobes").insert({ name: "Cozy", kind: "feeling" }).select("id").single();
  assert.ifError(wardrobe.error);
  const outfit = await ana.db.rpc("save_outfit", { p_id: null, p_name: "One", p_wardrobe_id: wardrobe.data.id, p_item_ids: [item.id] });
  assert.ifError(outfit.error);
  const save = (db, id, items) => db.rpc("save_outfit", { p_id: id, p_name: "Two", p_wardrobe_id: null, p_item_ids: items });

  for (const [who, db] of [["another member", ben.db], ["a non-member", outsider.db], ["a visitor", visitor]]) {
    for (const table of ["items", "wardrobes", "outfits", "outfit_items", "photo_edits"]) {
      await refused(`${who} reading ${table}`, db.from(table).select("*").eq("user_id", ana.id));
    }
    await refused(`${who} changing an item`, db.from("items").update({ name: "x" }).eq("id", item.id).select());
    await refused(`${who} deleting an item`, db.from("items").delete().eq("id", item.id).select());
    await refused(`${who} opening a photo`, db.storage.from("clothes").download(item.original_path));
    await refused(`${who} listing photos`, db.storage.from("clothes").list(`${ana.id}/${item.id}`));
    await refused(`${who} making a photo link`, db.storage.from("clothes").createSignedUrl(item.original_path, 60));
    await refused(`${who} deleting a photo`, db.storage.from("clothes").remove([item.original_path]));
    await refused(`${who} adding a photo for someone else`, db.storage.from("clothes").upload(`${ana.id}/x.jpg`, photo));
    await refused(`${who} reserving a flat picture`, db.rpc("claim_photo_edit", { p_user: ana.id, p_item: item.id, p_per_person: 9, p_total: 9 }));
    await refused(`${who} changing an outfit`, save(db, outfit.data, []));
  }
  await refused("a non-member adding an item", outsider.db.from("items").insert(newItem(outsider.id)).select());
  await refused("a non-member adding a photo", outsider.db.storage.from("clothes").upload(`${outsider.id}/x.jpg`, photo));
  await refused("an item in someone else's name", ben.db.from("items").insert({ ...newItem(ana.id), user_id: ana.id }).select());
  await refused("an item pointing at someone else's photo", ben.db.from("items").update({ display_path: item.original_path }).eq("id", benItem.id).select());
  await refused("an outfit with someone else's item", save(ben.db, null, [item.id]));
  await refused("someone else's wardrobe", ben.db.from("wardrobe_items").insert({ wardrobe_id: wardrobe.data.id, item_id: benItem.id }).select());
  await refused("writing to the spending count", ana.db.from("photo_edits").insert({ user_id: ana.id }).select());

  const claims = await Promise.all(Array.from({ length: 8 }, () =>
    admin.rpc("claim_photo_edit", { p_user: ana.id, p_item: item.id, p_per_person: 3, p_total: 1e6 })));
  assert.equal(claims.filter((c) => c.data).length, 3);
  console.log("ok 8 requests at once against a limit of 3 gives 3");
  await admin.from("photo_edits").delete().eq("user_id", ana.id);

  assert.ifError((await ana.db.from("wardrobes").delete().eq("id", wardrobe.data.id)).error);
  const kept = await ana.db.from("outfits").select("wardrobe_id, outfit_items(item_id)").single();
  assert.deepEqual(kept.data, { wardrobe_id: null, outfit_items: [{ item_id: item.id }] });
  console.log("ok deleting a wardrobe keeps its outfits");
  await ana.db.storage.from("clothes").remove([item.original_path]);
  console.log("All privacy checks passed");
} finally {
  for (const id of made) await admin.auth.admin.deleteUser(id);
}
