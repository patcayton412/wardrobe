import { flatten } from "@/lib/flatten";
import { adminClient, clientFor, fail } from "@/lib/server";
import { BUCKET } from "@/lib/supabase";

export const maxDuration = 120;

const limit = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return value?.trim() && Number.isFinite(n) ? n : fallback;
};

export async function POST(request: Request) {
  const admin = adminClient();
  if (!admin || !process.env.GEMINI_API_KEY) {
    return fail(503, "Flat pictures are not set up yet, so your own photo is shown.");
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return fail(401, "Sign in again.");
  const db = clientFor(token);
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user?.app_metadata.member) return fail(401, "Sign in again.");
  const userId = auth.user.id;

  const body = await request.json().catch(() => null);
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 300) : "";
  const { data: item } = await db
    .from("items").select("id, category, original_path").eq("id", String(body?.itemId)).maybeSingle();
  if (!item) return fail(404, "That item no longer exists.");

  const photo = await db.storage.from(BUCKET).download(item.original_path);
  if (!photo.data) return fail(404, "The original photo could not be found.");

  const claim = await admin.rpc("claim_photo_edit", {
    p_user: userId,
    p_item: item.id,
    p_per_person: limit(process.env.MONTHLY_EDITS_PER_PERSON, 60),
    p_total: limit(process.env.MONTHLY_EDITS_TOTAL, 300),
  });
  if (claim.error) {
    console.error("claim", claim.error);
    return fail(500, "Something went wrong. Try again.");
  }
  if (!claim.data) return fail(429, "This month's limit for flat pictures is used up. It resets on the 1st.");
  const editId: string = claim.data;

  let picture: Buffer;
  try {
    picture = await flatten(Buffer.from(await photo.data.arrayBuffer()), item.category, note);
  } catch (error) {
    console.error("flatten", error);
    await admin.from("photo_edits").update({ status: "failed" }).eq("id", editId);
    return fail(502, "The flat picture could not be made. Your photo is safe, so try again.");
  }

  const path = `${userId}/${item.id}/${editId}.webp`;
  const upload = await admin.storage.from(BUCKET).upload(path, picture, { contentType: "image/webp" });
  if (upload.error) {
    console.error("upload", upload.error);
    return fail(500, "The flat picture could not be saved. Try again.");
  }
  await admin.from("photo_edits").update({ status: "done", path }).eq("id", editId);
  const { data: updated } = await admin
    .from("items").update({ display_path: path }).eq("id", item.id).select("id");
  if (!updated?.length) {
    // The item was deleted while the picture was being made.
    await admin.storage.from(BUCKET).remove([path]);
    return fail(404, "That item no longer exists.");
  }
  return Response.json({ path });
}
