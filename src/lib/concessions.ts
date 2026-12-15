export interface ConcessionItem {
  id: string;
  name: string;
  description: string;
  price: number;
  emoji: string;
  category: "popcorn" | "drinks" | "combos" | "snacks";
}

// A fixed menu, like SEAT_CLASSES -- no admin CRUD needed for this to be
// useful, and prices are looked up server-side from here, never trusted
// from the client.
export const CONCESSION_ITEMS: ConcessionItem[] = [
  {
    id: "popcorn-regular",
    name: "Popcorn (Regular)",
    description: "Butter, salted",
    price: 6,
    emoji: "🍿",
    category: "popcorn",
  },
  {
    id: "popcorn-large",
    name: "Popcorn (Large)",
    description: "Butter, salted",
    price: 9,
    emoji: "🍿",
    category: "popcorn",
  },
  {
    id: "soda-regular",
    name: "Soft Drink",
    description: "Free refill at the stand",
    price: 4,
    emoji: "🥤",
    category: "drinks",
  },
  {
    id: "nachos",
    name: "Nachos & Cheese",
    description: "Warm cheese sauce, jalapeños on the side",
    price: 7,
    emoji: "🧀",
    category: "snacks",
  },
  {
    id: "candy",
    name: "Movie Candy",
    description: "Pick of the box",
    price: 4,
    emoji: "🍬",
    category: "snacks",
  },
  {
    id: "combo-duo",
    name: "Duo Combo",
    description: "Large popcorn + 2 soft drinks",
    price: 15,
    emoji: "🎬",
    category: "combos",
  },
];

export const CONCESSION_ITEMS_BY_ID: Record<string, ConcessionItem> =
  Object.fromEntries(CONCESSION_ITEMS.map((item) => [item.id, item]));
