/**
 * Business types offered at signup. Each type decides:
 *  - the words we use in the dashboard and in the AI's instructions
 *  - what the AI can DO (take bookings / take orders)
 *  - which common questions we pre-fill for the owner to answer
 * Add a new business type here and it appears everywhere.
 */
export const BUSINESS_TYPE_KEYS = [
  "restaurant",
  "online_store",
  "retail_store",
  "salon",
  "clinic",
  "auto_shop",
  "services",
  "other",
] as const;
export type BusinessType = (typeof BUSINESS_TYPE_KEYS)[number];

export type FaqTemplate = { key: string; question: string; hint: string };

export type BusinessTypeConfig = {
  label: string;
  emoji: string;
  blurb: string;
  /** Dashboard word for the catalog: "Menu", "Products", "Services". */
  catalog: string;
  /** What one catalog row is called. */
  item: string;
  /** Word for a business of this type in the AI's instructions. */
  noun: string;
  takesBookings: boolean;
  bookingWord: string; // "reservation" | "appointment"
  takesOrders: boolean;
  /** Placeholder shown in the quick-add box. */
  itemExample: string;
  /** Whether the "cuisine" style field makes sense, and what to call it. */
  categoryLabel: string;
  categoryPlaceholder: string;
  faqs: FaqTemplate[];
};

const SHARED_FAQS: FaqTemplate[] = [
  { key: "payment", question: "What payment methods do you accept?", hint: "Cash, cards, Apple Pay…" },
  { key: "parking", question: "Do you have parking?", hint: "Free lot behind the building, street parking…" },
];

export const BUSINESS_TYPES: Record<BusinessType, BusinessTypeConfig> = {
  restaurant: {
    label: "Restaurant / Café",
    emoji: "🍽️",
    blurb: "Dine-in, takeout, bars, food trucks",
    catalog: "Menu",
    item: "dish",
    noun: "restaurant",
    takesBookings: true,
    bookingWord: "reservation",
    takesOrders: true,
    itemExample: "Classic Burger - 13.50",
    categoryLabel: "Cuisine",
    categoryPlaceholder: "American grill",
    faqs: [
      { key: "delivery", question: "Do you deliver?", hint: "No — pickup only, or via Uber Eats / DoorDash…" },
      { key: "reservations", question: "Do you take reservations?", hint: "Yes, parties of 1–12. Larger groups: call us." },
      { key: "allergies", question: "Do you handle food allergies?", hint: "We take allergies seriously, but cannot guarantee…" },
      { key: "vegetarian", question: "Do you have vegetarian or gluten-free options?", hint: "List a few dishes" },
      { key: "kids", question: "Is there a kids menu?", hint: "Yes, $7.99 for ages 12 and under" },
      { key: "events", question: "Do you host private events?", hint: "Back room seats 40" },
      ...SHARED_FAQS,
    ],
  },
  online_store: {
    label: "Online store",
    emoji: "🛒",
    blurb: "Sells products on a website, Etsy, Shopify, Amazon…",
    catalog: "Products",
    item: "product",
    noun: "online store",
    takesBookings: false,
    bookingWord: "booking",
    takesOrders: false,
    itemExample: "Leather Wallet - 45",
    categoryLabel: "What you sell",
    categoryPlaceholder: "Handmade leather goods",
    faqs: [
      { key: "shipping", question: "How long does shipping take?", hint: "3–5 business days within the US" },
      { key: "shipping_cost", question: "How much is shipping?", hint: "Free over $50, otherwise $5.99" },
      { key: "returns", question: "What is your return policy?", hint: "30 days, unused items" },
      { key: "track", question: "How can I track my order?", hint: "Tracking link is emailed when it ships" },
      { key: "intl", question: "Do you ship internationally?", hint: "US only / Canada too…" },
      { key: "payment", question: "What payment methods do you accept?", hint: "Cards, PayPal, Apple Pay" },
    ],
  },
  retail_store: {
    label: "Shop / Retail store",
    emoji: "🏪",
    blurb: "Boutique, grocery, phone shop, hardware…",
    catalog: "Products",
    item: "product",
    noun: "store",
    takesBookings: false,
    bookingWord: "booking",
    takesOrders: true,
    itemExample: "Phone Case - 15",
    categoryLabel: "What you sell",
    categoryPlaceholder: "Phone accessories",
    faqs: [
      { key: "stock", question: "How can I check if an item is in stock?", hint: "Ask us — we'll check the shelf" },
      { key: "returns", question: "What is your return policy?", hint: "Within 14 days with receipt" },
      { key: "pickup", question: "Can I reserve an item and pick it up later?", hint: "Yes, we hold it for 24 hours" },
      { key: "delivery", question: "Do you deliver?", hint: "Local delivery within 5 miles" },
      ...SHARED_FAQS,
    ],
  },
  salon: {
    label: "Salon / Barber / Spa",
    emoji: "💇",
    blurb: "Hair, nails, beauty, massage",
    catalog: "Services",
    item: "service",
    noun: "salon",
    takesBookings: true,
    bookingWord: "appointment",
    takesOrders: false,
    itemExample: "Men's Haircut - 30",
    categoryLabel: "Type of salon",
    categoryPlaceholder: "Barber shop",
    faqs: [
      { key: "walkins", question: "Do you take walk-ins?", hint: "Yes when we have space, appointments preferred" },
      { key: "cancel", question: "What is your cancellation policy?", hint: "Free up to 24 hours before" },
      { key: "late", question: "What if I am running late?", hint: "Up to 10 minutes, then we may reschedule" },
      { key: "deposit", question: "Do I need to pay a deposit?", hint: "No / $20 for color services" },
      ...SHARED_FAQS,
    ],
  },
  clinic: {
    label: "Clinic / Dentist / Health",
    emoji: "🩺",
    blurb: "Doctors, dentists, therapists, vets",
    catalog: "Services",
    item: "service",
    noun: "clinic",
    takesBookings: true,
    bookingWord: "appointment",
    takesOrders: false,
    itemExample: "Teeth Cleaning - 120",
    categoryLabel: "Specialty",
    categoryPlaceholder: "Family dentistry",
    faqs: [
      { key: "insurance", question: "Which insurance plans do you accept?", hint: "List the main ones" },
      { key: "newpatients", question: "Are you accepting new patients?", hint: "Yes" },
      { key: "emergency", question: "What should I do in an emergency?", hint: "Call 911 / our after-hours line" },
      { key: "cancel", question: "What is your cancellation policy?", hint: "24 hours notice" },
      { key: "first_visit", question: "What should I bring to my first visit?", hint: "ID, insurance card, forms" },
      ...SHARED_FAQS,
    ],
  },
  auto_shop: {
    label: "Auto repair / Car wash",
    emoji: "🚗",
    blurb: "Mechanics, tires, detailing, car wash",
    catalog: "Services",
    item: "service",
    noun: "shop",
    takesBookings: true,
    bookingWord: "appointment",
    takesOrders: false,
    itemExample: "Oil Change - 59",
    categoryLabel: "Type of shop",
    categoryPlaceholder: "Auto repair",
    faqs: [
      { key: "estimate", question: "Do you give free estimates?", hint: "Yes, bring the car in" },
      { key: "wait", question: "How long does a typical repair take?", hint: "Oil change 30 min, brakes 2–3 hours" },
      { key: "warranty", question: "Do you offer a warranty?", hint: "12 months / 12,000 miles" },
      { key: "dropoff", question: "Can I drop my car off early or after hours?", hint: "Key drop box available" },
      ...SHARED_FAQS,
    ],
  },
  services: {
    label: "Local service business",
    emoji: "🛠️",
    blurb: "Cleaning, plumbing, lawn care, tutoring…",
    catalog: "Services",
    item: "service",
    noun: "business",
    takesBookings: true,
    bookingWord: "appointment",
    takesOrders: false,
    itemExample: "Home Cleaning (2 bedrooms) - 120",
    categoryLabel: "What you do",
    categoryPlaceholder: "Home cleaning",
    faqs: [
      { key: "area", question: "Which areas do you serve?", hint: "Houston and 20 miles around" },
      { key: "quote", question: "How do I get a quote?", hint: "Free quote by phone within 24 hours" },
      { key: "insured", question: "Are you licensed and insured?", hint: "Yes" },
      { key: "cancel", question: "What is your cancellation policy?", hint: "24 hours notice" },
      { key: "payment", question: "What payment methods do you accept?", hint: "Cash, card, Zelle" },
    ],
  },
  other: {
    label: "Something else",
    emoji: "✨",
    blurb: "Tell us what you do on the next step",
    catalog: "Services & products",
    item: "item",
    noun: "business",
    takesBookings: true,
    bookingWord: "appointment",
    takesOrders: false,
    itemExample: "Consultation - 50",
    categoryLabel: "What you do",
    categoryPlaceholder: "Describe your business in a few words",
    faqs: [
      { key: "area", question: "Where are you located / which areas do you serve?", hint: "Address or service area" },
      { key: "cancel", question: "What is your cancellation policy?", hint: "24 hours notice" },
      ...SHARED_FAQS,
    ],
  },
};

export function businessTypeOf(value: string | null | undefined): BusinessTypeConfig & { key: BusinessType } {
  const key = (BUSINESS_TYPE_KEYS as readonly string[]).includes(value ?? "") ? (value as BusinessType) : "restaurant";
  return { key, ...BUSINESS_TYPES[key] };
}

/**
 * "Name - 12.50" per line (also accepts "|", ":" or "," before the price).
 * Returns the items plus the lines we could not understand.
 */
export function parseItemLines(
  text: string,
  defaultCategory: string,
): { items: { category: string; name: string; price: number }[]; bad: string[] } {
  const items: { category: string; name: string; price: number }[] = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(.{1,120}?)\s*[-–—|:,]\s*\$?\s*(\d{1,6}(?:\.\d{1,2})?)\s*$/);
    if (!m) {
      bad.push(line.slice(0, 60));
      continue;
    }
    items.push({ category: defaultCategory, name: m[1].trim(), price: Number(m[2]) });
  }
  return { items, bad };
}
