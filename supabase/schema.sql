-- Run once in the Supabase SQL editor of your project.
-- Row level security is on with no policies, so only the server (service role key) can read or write.

create table if not exists weeks (
  message_id  text primary key,                 -- Gmail message id
  kind        text not null check (kind in ('timetable', 'mess')),
  subject     text,
  file_name   text,
  received    timestamptz not null,
  range_start date,
  range_end   date,
  data        jsonb not null,                    -- parsed week
  created_at  timestamptz not null default now()
);
create index if not exists weeks_kind_received on weeks (kind, received desc);

create table if not exists assignments (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  due        timestamptz not null,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists meta (
  key   text primary key,
  value jsonb
);

alter table weeks enable row level security;
alter table assignments enable row level security;
alter table meta enable row level security;
