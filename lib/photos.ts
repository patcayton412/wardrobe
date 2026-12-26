import { BUCKET, supabase } from "./supabase";
import type { Category, Item } from "./types";

const MAX_SIDE = 1600;

/** Shrinks a photo and saves it as a JPEG, which also removes its location data. */
export async function preparePhoto(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This browser cannot open that photo. Try a JPEG or PNG.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The photo could not be read."))), "image/jpeg", 0.88),
  );
}

export async function addItem(userId: string, photo: Blob, category: Category, name: string) {
  const id = crypto.randomUUID();
  const path = `${userId}/${id}/original.jpg`;
  const files = supabase().storage.from(BUCKET);
  const upload = await files.upload(path, photo, { contentType: "image/jpeg" });
  if (upload.error) throw new Error("The photo did not upload. Check your connection and try again.");
  const { error } = await supabase()
    .from("items").insert({ id, name: name.trim(), category, original_path: path, display_path: path });
  if (error) {
    await files.remove([path]);
    throw new Error("The item was not saved. Try again.");
  }
  return id;
}

export async function requestFlat(itemId: string, note = "") {
  const { data } = await supabase().auth.getSession();
  const response = await fetch("/api/flatten", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify({ itemId, note }),
  }).catch(() => null);
  if (response?.ok) return;
  const body = await response?.json().catch(() => null);
  throw new Error(body?.error ?? "The flat picture could not be made. Try again.");
}

export async function deleteItem(item: Item) {
  const folder = item.original_path.slice(0, item.original_path.lastIndexOf("/"));
  const files = supabase().storage.from(BUCKET);
  const { data } = await files.list(folder, { limit: 1000 });
  const { error } = await supabase().from("items").delete().eq("id", item.id);
  if (error) throw new Error("The item was not deleted. Try again.");
  if (data?.length) await files.remove(data.map((f) => `${folder}/${f.name}`));
}
