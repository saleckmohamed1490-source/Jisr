-- Self-signup onboarding: business type, 24h flag, onboarding answers, third plan.
alter table public.restaurants drop constraint if exists restaurants_plan_check;
alter table public.restaurants add constraint restaurants_plan_check check (plan in ('starter','pro','business'));

alter table public.restaurants add column if not exists business_type text not null default 'restaurant';
alter table public.restaurants add column if not exists always_open boolean not null default false;
alter table public.restaurants add column if not exists onboarding jsonb not null default '{}'::jsonb;
alter table public.restaurants add column if not exists onboarded_at timestamptz;
alter table public.restaurants drop constraint if exists restaurants_business_type_check;
alter table public.restaurants add constraint restaurants_business_type_check
  check (business_type in ('restaurant','online_store','retail_store','salon','clinic','auto_shop','services','other'));
