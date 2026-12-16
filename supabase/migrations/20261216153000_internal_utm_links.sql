-- 社内向け数値画面 (/internal/numbers/utm): UTM リンク管理表。
--
-- 広告 (paid_social / paid_video 等) と自然流入 (organic_social / organic_video 等) の
-- UTM リンクを一元管理し、命名ブレや utm_medium 欠損による「不明」混入を防ぐ。
--
-- すべて service_role 専用。

begin;

create table if not exists public.internal_utm_links (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(trim(label)) between 1 and 120),
  link_type text not null default 'web' check (link_type in ('web', 'line')),
  base_path text not null default '/' check (char_length(base_path) between 1 and 200 and left(base_path, 1) = '/'),
  liff_id text null check (liff_id is null or char_length(trim(liff_id)) between 1 and 100),
  utm_source text not null check (char_length(trim(utm_source)) between 1 and 100),
  utm_medium text not null check (char_length(trim(utm_medium)) between 1 and 100),
  utm_campaign text not null check (char_length(trim(utm_campaign)) between 1 and 120),
  utm_content text null check (utm_content is null or char_length(trim(utm_content)) between 1 and 120),
  note text null check (note is null or char_length(note) <= 500),
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  created_by text null check (created_by is null or char_length(created_by) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists internal_utm_links_created_at_idx
  on public.internal_utm_links (created_at desc);

create index if not exists internal_utm_links_source_medium_idx
  on public.internal_utm_links (utm_source, utm_medium);

alter table public.internal_utm_links enable row level security;

revoke all on table public.internal_utm_links from public, anon, authenticated;

grant select, insert, update, delete on table public.internal_utm_links to service_role;

commit;
