-- أوامر الموقع إلى الوكيل المحلي (بحث عن كاميرات، إضافة كاميرا) + قائمة كاميرات الموقع.
create table camera_guard.commands (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references camera_guard.sites(id) on delete cascade,
  kind text not null check (kind in ('scan', 'add_camera')),
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'error')),
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on camera_guard.commands (site_id, created_at desc);
alter table camera_guard.commands enable row level security;
alter table camera_guard.sites add column cameras jsonb not null default '[]';
