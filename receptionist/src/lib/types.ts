export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type TimeRange = { open: string; close: string }; // "HH:MM" 24h
export type OpeningHours = Partial<Record<Weekday, TimeRange[]>>;

export const PLANS = {
  starter: { label: "Starter — calls", price: 250 },
  pro: { label: "Pro — calls + chat + Instagram/Facebook", price: 400 },
} as const;
export type Plan = keyof typeof PLANS;

export const RESTAURANT_STATUSES = ["trial", "active", "paused"] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];

export const CHANNELS = ["phone", "web_chat", "instagram", "facebook"] as const;
export type Channel = (typeof CHANNELS)[number];

export const INTENTS = ["reservation", "order", "question", "complaint", "other"] as const;
export type Intent = (typeof INTENTS)[number];

export const RESERVATION_STATUSES = ["new", "confirmed", "cancelled"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const ORDER_STATUSES = ["new", "confirmed", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type Restaurant = {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  address: string | null;
  timezone: string;
  opening_hours: OpeningHours;
  cuisine: string | null;
  languages: string[];
  owner_email: string | null;
  notification_email: string | null;
  notification_phone: string | null;
  plan: Plan;
  status: RestaurantStatus;
  trial_ends_at: string | null;
  voice_agent_id?: string | null;
  created_at: string;
};

export type MenuItem = {
  id: string;
  restaurant_id: string;
  category: string;
  name: string;
  description: string | null;
  price: number;
  is_available: boolean;
  dietary_tags: string[];
  sort_order: number;
};

export type Faq = {
  id: string;
  restaurant_id: string;
  question: string;
  answer: string;
  sort_order: number;
};

export type TranscriptLine = { role: "customer" | "assistant"; text: string; at?: string };

export type Conversation = {
  id: string;
  restaurant_id: string;
  channel: Channel;
  customer_name: string | null;
  customer_phone: string | null;
  transcript: TranscriptLine[];
  summary: string | null;
  intent: Intent;
  needs_attention: boolean;
  created_at: string;
};

export type Reservation = {
  id: string;
  restaurant_id: string;
  conversation_id: string | null;
  customer_name: string;
  customer_phone: string;
  party_size: number;
  date_time: string;
  notes: string | null;
  status: ReservationStatus;
  created_at: string;
};

export type OrderItem = { name: string; quantity: number; unit_price?: number; notes?: string };

export type Order = {
  id: string;
  restaurant_id: string;
  conversation_id: string | null;
  customer_name: string;
  customer_phone: string;
  items: OrderItem[];
  total: number | null;
  pickup_time: string | null;
  notes: string | null;
  status: OrderStatus;
  created_at: string;
};

/** Result returned by every form Server Action, shown to the user. */
export type ActionResult = { ok: boolean; message: string } | null;
