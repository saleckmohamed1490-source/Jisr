-- =====================================================================
-- AI Receptionist — Phase 1 database
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run
-- =====================================================================

-- Helper: keep updated_at fresh automatically
create or replace function public.rcp_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- restaurants
-- opening_hours format (times are local to the restaurant's timezone):
--   {"monday":[{"open":"11:00","close":"15:00"},{"open":"17:00","close":"22:00"}],
--    "tuesday":[], ...}         -- [] means closed that day
--   A close time earlier than the open time means "after midnight" (e.g. 18:00-02:00).
-- ---------------------------------------------------------------------
create table public.restaurants (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (length(trim(name)) > 0),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  phone              text,
  address            text,
  timezone           text not null default 'America/Chicago',
  opening_hours      jsonb not null default '{}'::jsonb,
  cuisine            text,
  languages          text[] not null default array['en','es'],
  owner_email        text,
  notification_email text,
  notification_phone text,
  plan               text not null default 'starter' check (plan in ('starter','pro')),
  status             text not null default 'trial' check (status in ('trial','active','paused')),
  trial_ends_at      timestamptz default (now() + interval '7 days'),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index restaurants_owner_email_idx on public.restaurants (lower(owner_email));
create trigger restaurants_updated_at before update on public.restaurants
  for each row execute function public.rcp_set_updated_at();

-- ---------------------------------------------------------------------
-- menu_items
-- ---------------------------------------------------------------------
create table public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category      text not null default 'Other',
  name          text not null check (length(trim(name)) > 0),
  description   text,
  price         numeric(10,2) not null check (price >= 0),
  is_available  boolean not null default true,
  dietary_tags  text[] not null default '{}',
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index menu_items_restaurant_idx on public.menu_items (restaurant_id, category, sort_order);
create trigger menu_items_updated_at before update on public.menu_items
  for each row execute function public.rcp_set_updated_at();

-- ---------------------------------------------------------------------
-- faqs
-- ---------------------------------------------------------------------
create table public.faqs (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  question      text not null check (length(trim(question)) > 0),
  answer        text not null check (length(trim(answer)) > 0),
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index faqs_restaurant_idx on public.faqs (restaurant_id, sort_order);
create trigger faqs_updated_at before update on public.faqs
  for each row execute function public.rcp_set_updated_at();

-- ---------------------------------------------------------------------
-- conversations
-- transcript format: [{"role":"customer"|"assistant","text":"...","at":"ISO date"}]
-- ---------------------------------------------------------------------
create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  restaurant_id   uuid not null references public.restaurants(id) on delete cascade,
  channel         text not null check (channel in ('phone','web_chat','instagram','facebook')),
  customer_name   text,
  customer_phone  text,
  transcript      jsonb not null default '[]'::jsonb,
  summary         text,
  intent          text not null default 'other'
                  check (intent in ('reservation','order','question','complaint','other')),
  needs_attention boolean not null default false,  -- true = staff should call back
  external_id     text,                            -- id from ElevenLabs / Meta, filled in later phases
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index conversations_restaurant_idx on public.conversations (restaurant_id, created_at desc);
create unique index conversations_external_idx on public.conversations (channel, external_id)
  where external_id is not null;
create trigger conversations_updated_at before update on public.conversations
  for each row execute function public.rcp_set_updated_at();

-- ---------------------------------------------------------------------
-- reservations
-- ---------------------------------------------------------------------
create table public.reservations (
  id              uuid primary key default gen_random_uuid(),
  restaurant_id   uuid not null references public.restaurants(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  customer_name   text not null,
  customer_phone  text not null,
  party_size      int not null check (party_size between 1 and 100),
  date_time       timestamptz not null,
  notes           text,
  status          text not null default 'new' check (status in ('new','confirmed','cancelled')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index reservations_restaurant_idx on public.reservations (restaurant_id, date_time);
create trigger reservations_updated_at before update on public.reservations
  for each row execute function public.rcp_set_updated_at();

-- ---------------------------------------------------------------------
-- orders (pickup)
-- items format: [{"name":"Classic Burger","quantity":2,"unit_price":13.5,"notes":"no onions"}]
-- ---------------------------------------------------------------------
create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  restaurant_id   uuid not null references public.restaurants(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  customer_name   text not null,
  customer_phone  text not null,
  items           jsonb not null default '[]'::jsonb,
  total           numeric(10,2),
  pickup_time     timestamptz,
  notes           text,
  status          text not null default 'new'
                  check (status in ('new','confirmed','completed','cancelled')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index orders_restaurant_idx on public.orders (restaurant_id, created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.rcp_set_updated_at();

-- ---------------------------------------------------------------------
-- Security
-- Row Level Security is ON with NO policies: the browser (anon / logged-in
-- keys) can read or write NOTHING directly. All access goes through our
-- Next.js server, which checks who you are first and then uses the secret key.
-- ---------------------------------------------------------------------
alter table public.restaurants   enable row level security;
alter table public.menu_items    enable row level security;
alter table public.faqs          enable row level security;
alter table public.conversations enable row level security;
alter table public.reservations  enable row level security;
alter table public.orders        enable row level security;

-- Our server uses the secret (service_role) key. Grant it explicitly, in case
-- the project does not auto-expose new tables to the Data API.
-- (Only OUR tables — this database may also host other apps.)
grant usage on schema public to service_role;
grant all on public.restaurants, public.menu_items, public.faqs,
             public.conversations, public.reservations, public.orders to service_role;
