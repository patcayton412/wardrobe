import "server-only";
import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import { categoryLabel, type Category } from "./types";

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3";

function instructions(category: Category, note: string) {
  const lines = [
    `Edit this photo into a flat-lay catalog picture of the one main clothing item in it (${categoryLabel(category).toLowerCase()}).`,
    "Show the whole item from directly above, laid flat and smoothed out, centered, filling most of the frame. Show a pair of shoes side by side.",
    "Remove the person, hanger, furniture, floor and any other items.",
    "Use even, neutral white studio light with no color cast and no strong shadows, on a plain pure white background.",
    "Correct the color for the light in the room, so that the item has its true color.",
    "Keep the item itself exactly as it is: same shape, proportions, length, neckline, seams, pockets, buttons, pattern, logos, lettering, texture and visible wear. Do not add, remove, restyle or tidy any detail.",
  ];
  if (note) lines.push(`The owner says about this item: "${note}". Follow this where it describes how the item should look.`);
  return lines.join("\n");
}

/** Sends the photo to Google's image model and returns a compact WebP picture. */
export async function flatten(photo: Buffer, category: Category, note: string) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const result = await ai.interactions.create({
    model: MODEL,
    input: [
      { type: "text", text: instructions(category, note) },
      { type: "image", mime_type: "image/jpeg", data: photo.toString("base64") },
    ],
    response_format: { type: "image", aspect_ratio: "4:5", image_size: "1K" },
    store: false,
  });
  const data = result.output_image?.data;
  if (!data) throw new Error(`No picture returned (status ${result.status ?? "unknown"})`);
  return sharp(Buffer.from(data, "base64")).webp({ quality: 88 }).toBuffer();
}
