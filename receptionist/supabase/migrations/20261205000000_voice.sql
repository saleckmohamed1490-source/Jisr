-- Phase 3: phone. Each restaurant gets its own ElevenLabs voice agent.
alter table public.restaurants add column if not exists voice_agent_id text;
create unique index if not exists restaurants_voice_agent_idx
  on public.restaurants (voice_agent_id) where voice_agent_id is not null;
