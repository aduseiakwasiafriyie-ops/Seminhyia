-- Run this once in the Supabase SQL editor.

-- 1. Private storage bucket
insert into storage.buckets (id, name, public)
values ('cloudbox', 'cloudbox', false)
on conflict (id) do nothing;

-- 2. Files table (one row per uploaded file or photo)
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  path text not null unique,          -- path inside the storage bucket
  mime_type text,
  size bigint,
  is_image boolean not null default false,
  favorite boolean not null default false,
  deleted_at timestamptz,             -- set = in trash
  created_at timestamptz not null default now()
);

create index if not exists files_owner_idx on public.files (owner, created_at desc);

alter table public.files enable row level security;

create policy "owner can read own files" on public.files
  for select using (auth.uid() = owner);
create policy "owner can insert own files" on public.files
  for insert with check (auth.uid() = owner);
create policy "owner can update own files" on public.files
  for update using (auth.uid() = owner);
create policy "owner can delete own files" on public.files
  for delete using (auth.uid() = owner);

-- 3. Storage policies: each user may only touch the folder named after their user id
create policy "users read own objects" on storage.objects
  for select using (bucket_id = 'cloudbox' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own objects" on storage.objects
  for insert with check (bucket_id = 'cloudbox' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users update own objects" on storage.objects
  for update using (bucket_id = 'cloudbox' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own objects" on storage.objects
  for delete using (bucket_id = 'cloudbox' and (storage.foldername(name))[1] = auth.uid()::text);
