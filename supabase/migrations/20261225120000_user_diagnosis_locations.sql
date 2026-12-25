-- 診断したときの接続元の国と都道府県の保存先。「世界の性格マップ」の集計に使う。
--
-- 配信基盤 (Cloudflare) が接続元から判定した国と都道府県だけを残す。IP アドレスと市区町村は残さない。
-- 都道府県は日本からの診断だけ。携帯回線や VPN では、実際にいる場所とずれることがある。
--
-- users に列を足さず別の表にする理由は user_demographics と同じ:
--   - 結果ページなどで読む users の行に、属性を混ぜない。
--   - 保存は診断の保存のあとに別で行い、失敗しても診断は止めない。
--
--   country:    ISO 3166-1 の2文字 (JP など)
--   prefecture: JIS の都道府県コード 01〜47。日本以外と、分からないときは null
--   created_at: この人の場所を初めて残した日時。updated_at: いちばん新しい診断の日時

begin;

create table if not exists public.user_diagnosis_locations (
  user_id uuid primary key references public.users(id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  prefecture text check (
    prefecture is null
    or (country = 'JP' and prefecture ~ '^(0[1-9]|[1-3][0-9]|4[0-7])$')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- サーバー (service_role) だけが読み書きする。ブラウザからは一切届かない。
alter table public.user_diagnosis_locations enable row level security;
revoke all on table public.user_diagnosis_locations from public, anon, authenticated;
grant select, insert, update, delete on table public.user_diagnosis_locations to service_role;

commit;
