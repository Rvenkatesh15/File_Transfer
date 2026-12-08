-- Run this script in your Supabase project's SQL Editor.
-- It creates the metadata tables, storage bucket, and authenticated-only RLS policies
-- so ONLY registered/logged-in users can read, upload, download, or delete files and snippets.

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

-- Remove any previous public/anon policies on shared_files
drop policy if exists "Allow public read of shared_files" on public.shared_files;
drop policy if exists "Allow public insert of shared_files" on public.shared_files;
drop policy if exists "Allow public delete of shared_files" on public.shared_files;
drop policy if exists "Allow authenticated read of shared_files" on public.shared_files;
drop policy if exists "Allow authenticated insert of shared_files" on public.shared_files;
drop policy if exists "Allow authenticated delete of shared_files" on public.shared_files;

create policy "Allow authenticated read of shared_files"
  on public.shared_files
  for select
  to authenticated
  using (true);

create policy "Allow authenticated insert of shared_files"
  on public.shared_files
  for insert
  to authenticated
  with check (true);

create policy "Allow authenticated delete of shared_files"
  on public.shared_files
  for delete
  to authenticated
  using (true);

-- Create the private storage bucket for uploaded files
insert into storage.buckets (id, name, public)
values ('transfers', 'transfers', false)
on conflict (id) do update set public = false;

-- Remove any previous public/anon storage policies on 'transfers'
drop policy if exists "Allow public upload to transfers bucket" on storage.objects;
drop policy if exists "Allow public download from transfers bucket" on storage.objects;
drop policy if exists "Allow public delete from transfers bucket" on storage.objects;
drop policy if exists "Allow authenticated upload to transfers bucket" on storage.objects;
drop policy if exists "Allow authenticated download from transfers bucket" on storage.objects;
drop policy if exists "Allow authenticated delete from transfers bucket" on storage.objects;

create policy "Allow authenticated upload to transfers bucket"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'transfers');

create policy "Allow authenticated download from transfers bucket"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'transfers');
  

create policy "Allow authenticated delete from transfers bucket"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'transfers');

-- Shared code snippet table (stores up to 1,000 lines of code across devices)
create table if not exists public.shared_snippets (
  id text primary key,
  content text not null default '',
  line_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.shared_snippets enable row level security;

-- Remove any previous public/anon policies on shared_snippets
drop policy if exists "Allow public read of shared_snippets" on public.shared_snippets;
drop policy if exists "Allow public insert of shared_snippets" on public.shared_snippets;
drop policy if exists "Allow public update of shared_snippets" on public.shared_snippets;
drop policy if exists "Allow public delete of shared_snippets" on public.shared_snippets;
drop policy if exists "Allow authenticated read of shared_snippets" on public.shared_snippets;
drop policy if exists "Allow authenticated insert of shared_snippets" on public.shared_snippets;
drop policy if exists "Allow authenticated update of shared_snippets" on public.shared_snippets;
drop policy if exists "Allow authenticated delete of shared_snippets" on public.shared_snippets;

create policy "Allow authenticated read of shared_snippets"
  on public.shared_snippets
  for select
  to authenticated
  using (true);

create policy "Allow authenticated insert of shared_snippets"
  on public.shared_snippets
  for insert
  to authenticated
  with check (true);

create policy "Allow authenticated update of shared_snippets"
  on public.shared_snippets
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Allow authenticated delete of shared_snippets"
  on public.shared_snippets
  for delete
  to authenticated
  using (true);
