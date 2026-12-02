-- Run this script once in your Supabase project's SQL Editor.
-- It creates the metadata table, storage bucket, and RLS policies
-- needed to upload and download files across devices without sign-in.

create table if not exists public.shared_files (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  file_type text not null,
  file_category text not null default 'unknown',
  file_description text not null default '',
  file_size bigint not null,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

alter table public.shared_files enable row level security;

create policy "Allow public read of shared_files"
  on public.shared_files
  for select
  to anon, authenticated
  using (true);

create policy "Allow public insert of shared_files"
  on public.shared_files
  for insert
  to anon, authenticated
  with check (true);

create policy "Allow public delete of shared_files"
  on public.shared_files
  for delete
  to anon, authenticated
  using (true);

-- Create the storage bucket for uploaded files
insert into storage.buckets (id, name, public)
values ('transfers', 'transfers', false)
on conflict (id) do nothing;

-- Allow anonymous/authenticated visitors to upload, download, and delete files in 'transfers'
create policy "Allow public upload to transfers bucket"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'transfers');

create policy "Allow public download from transfers bucket"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'transfers');

  

create policy "Allow public delete from transfers bucket"
  on storage.objects
  for delete
  to anon, authenticated
  using (bucket_id = 'transfers');

-- Shared code snippet table (stores up to 1,000 lines of code across devices)
create table if not exists public.shared_snippets (
  id text primary key,
  content text not null default '',
  line_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.shared_snippets enable row level security;

drop policy if exists "Allow public read of shared_snippets" on public.shared_snippets;
create policy "Allow public read of shared_snippets"
  on public.shared_snippets
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert of shared_snippets" on public.shared_snippets;
create policy "Allow public insert of shared_snippets"
  on public.shared_snippets
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow public update of shared_snippets" on public.shared_snippets;
create policy "Allow public update of shared_snippets"
  on public.shared_snippets
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow public delete of shared_snippets" on public.shared_snippets;
create policy "Allow public delete of shared_snippets"
  on public.shared_snippets
  for delete
  to anon, authenticated
  using (true);
