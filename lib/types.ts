export const CATEGORIES = [
  { id: "top", label: "Top", plural: "Tops" },
  { id: "bottom", label: "Bottom", plural: "Bottoms" },
  { id: "dress", label: "Dress or jumpsuit", plural: "Dresses" },
  { id: "outerwear", label: "Jacket or coat", plural: "Jackets" },
  { id: "shoes", label: "Shoes", plural: "Shoes" },
  { id: "bag", label: "Bag", plural: "Bags" },
  { id: "accessory", label: "Accessory", plural: "Accessories" },
] as const;

export type Category = (typeof CATEGORIES)[number]["id"];

export const KINDS = [
  { id: "feeling", label: "Feeling", example: "Cozy" },
  { id: "season", label: "Season", example: "Winter" },
  { id: "other", label: "Something else", example: "Work trips" },
] as const;

export type Kind = (typeof KINDS)[number]["id"];

export type Item = {
  id: string;
  name: string;
  category: Category;
  original_path: string;
  display_path: string;
  created_at: string;
};
export type Wardrobe = { id: string; name: string; kind: Kind; itemIds: string[] };
export type Outfit = { id: string; name: string; wardrobe_id: string | null; itemIds: string[] };

/** Finishes the sentence "Add …". */
export const ADD_LABEL: Record<Category, string> = {
  top: "Add a top",
  bottom: "Add a bottom",
  dress: "Add a dress or jumpsuit",
  outerwear: "Add a jacket or coat",
  shoes: "Add shoes",
  bag: "Add a bag",
  accessory: "Add an accessory",
};

export const categoryLabel = (id: Category) => CATEGORIES.find((c) => c.id === id)!.label;
export const itemName = (item: Pick<Item, "name" | "category">) =>
  item.name || categoryLabel(item.category);
