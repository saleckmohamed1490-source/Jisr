-- حارس الكاميرا: مخطط معزول تمامًا (لا يُعرض عبر REST/GraphQL ولا يستخدم Supabase Auth).
-- الوصول الوحيد عبر دالة Edge باسم cg-api (اتصال مباشر بصلاحية الخادم).
create schema if not exists camera_guard;
revoke all on schema camera_guard from public, anon, authenticated;

create table camera_guard.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and char_length(email) between 5 and 120),
  pw_hash text not null,
  created_at timestamptz not null default now()
);

create table camera_guard.sessions (
  token_hash text primary key,
  user_id uuid not null references camera_guard.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on camera_guard.sessions (user_id);

create table camera_guard.sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references camera_guard.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  ingest_key_hash text not null unique,
  last_seen timestamptz,
  created_at timestamptz not null default now()
);
create index on camera_guard.sites (user_id);

create table camera_guard.alerts (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references camera_guard.sites(id) on delete cascade,
  camera text not null check (char_length(camera) between 1 and 60),
  image_path text,
  label text check (label in ('real', 'false')),
  created_at timestamptz not null default now()
);
create index on camera_guard.alerts (site_id, created_at desc);

create table camera_guard.login_attempts (
  id bigint generated always as identity primary key,
  key text not null,
  ok boolean not null,
  created_at timestamptz not null default now()
);
create index on camera_guard.login_attempts (key, created_at);

-- RLS مفعّل بلا أي سياسة: يمنع anon/authenticated حتى لو كُشف المخطط يومًا.
alter table camera_guard.users          enable row level security;
alter table camera_guard.sessions       enable row level security;
alter table camera_guard.sites          enable row level security;
alter table camera_guard.alerts         enable row level security;
alter table camera_guard.login_attempts enable row level security;
