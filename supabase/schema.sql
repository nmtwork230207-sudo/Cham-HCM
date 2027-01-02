-- Run once in the Supabase SQL Editor. No browser access to editorial data.
begin;
create table if not exists public.cham_revisions (
  rev integer primary key check (rev > 0), published boolean not null,
  label text not null, actor text not null, created timestamptz not null, data jsonb not null
);
create index if not exists cham_live on public.cham_revisions(published, rev desc);
create table if not exists public.cham_inbox (
  id uuid primary key, request_id uuid not null unique, created timestamptz not null,
  state text not null check (state in ('pending','reviewed','archived')), payload jsonb not null
);
create table if not exists public.cham_media (
  id uuid primary key, name text not null, created timestamptz not null
);
alter table public.cham_media add column if not exists mime text not null default 'image/webp';
alter table public.cham_revisions enable row level security;
alter table public.cham_inbox enable row level security;
alter table public.cham_media enable row level security;
revoke all on public.cham_revisions, public.cham_inbox, public.cham_media from public, anon, authenticated;
grant select, insert on public.cham_revisions, public.cham_media to service_role;
grant select, insert, delete, update on public.cham_inbox to service_role;
insert into storage.buckets (id, name, public, file_size_limit)
values ('cham-private', 'cham-private', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;
commit;
