-- X 広告の数字を、キャンペーン単位で残す (2026-11-30)。
--
-- これまでの取り込み (ad_spend_hourly) は、アカウントごとに足し合わせてから保存していたため、
-- どのキャンペーン (= どの投稿・どの絞り込み) の診断 1 件が高いのかが後から分からなかった。
-- 同じ X Ads API の取り込みの中で、足し合わせる前のキャンペーン単位の数字と、キャンペーンの
-- 中身 (投稿・リンク・年代や性別の絞り込み) を、次の 2 つの表に残す。
--   * x_ad_campaigns        : キャンペーン 1 つにつき 1 行 (名前・投稿・リンク・絞り込み)
--   * x_ad_campaign_hourly  : キャンペーン × 日本時間の 1 時間ごとの実績
-- ad_spend_hourly (利益や CPA の計算に使っている表) は今までどおり。
--
-- すべて service_role 専用。

begin;

create table if not exists public.x_ad_campaigns (
  campaign_id text primary key check (campaign_id ~ '^[a-z0-9]{1,32}$'),
  account_id text not null check (account_id ~ '^[a-z0-9]{1,32}$'),
  account_name text,
  -- キャンペーン名から決めたアカウント記号 (ad_accounts.code と同じもの)。読めなければ null。
  account_code text,
  name text not null,
  -- キャンペーンの中の広告グループの数と、出している投稿 (X のポスト ID)。
  line_items integer,
  tweet_ids text[] not null default '{}',
  -- 投稿の本文 (先頭だけ) と、投稿・カードに付いたリンク。
  tweet_text text,
  link_urls text[] not null default '{}',
  -- リンクの utm_campaign / utm_content (サイト側の診断と突き合わせるため)。
  utm_campaign text,
  utm_content text,
  -- 広告グループの絞り込み (年代・性別など)。{ "AGE": ["AGE_18_TO_34"], "GENDER": ["1"] } の形。
  targeting jsonb not null default '{}'::jsonb,
  -- 中身を X から読んだ時刻と、読めなかった部分。
  details_fetched_at timestamptz,
  details_errors text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists x_ad_campaigns_account_idx
  on public.x_ad_campaigns (account_id);

create table if not exists public.x_ad_campaign_hourly (
  campaign_id text not null references public.x_ad_campaigns (campaign_id) on delete cascade,
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  spend_jpy numeric(12, 2) not null default 0 check (spend_jpy >= 0),
  impressions integer not null default 0 check (impressions >= 0),
  -- clicks はすべてのクリック、url_clicks はリンクのクリック。
  clicks integer not null default 0 check (clicks >= 0),
  url_clicks integer not null default 0 check (url_clicks >= 0),
  -- X で数えたコンバージョン。{ "conversion_custom.post_engagement": 3, ... } の形
  -- (どの指標が診断完了に当たるかは、本物の応答を見て決める)。
  conversions jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (campaign_id, day, hour)
);

create index if not exists x_ad_campaign_hourly_day_idx
  on public.x_ad_campaign_hourly (day);

alter table public.x_ad_campaigns enable row level security;
alter table public.x_ad_campaign_hourly enable row level security;

revoke all on table public.x_ad_campaigns, public.x_ad_campaign_hourly
from public, anon, authenticated;

grant select, insert, update, delete on table
  public.x_ad_campaigns,
  public.x_ad_campaign_hourly
to service_role;

-- 1 アカウント分の取り込みを保存する。
--   p_campaigns: [{ campaign_id, account_name, account_code, name }]  (無ければ作り、名前を直す)
--   p_rows     : [{ campaign_id, day, hour, spend, impressions, clicks, url_clicks, conversions }]
--   p_from / p_to: 取り直した期間 (日本時間、p_from 以上 p_to 未満)。この期間にある、
--                  このアカウントのキャンペーンの行を入れ替える (0 の時間帯は行を作らない)。
-- 戻り値は保存した行数。
create or replace function public.x_ad_campaign_stats_replace(
  p_account_id text,
  p_campaigns jsonb,
  p_rows jsonb,
  p_from timestamp,
  p_to timestamp
)
returns integer
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $function$
declare
  v_count integer;
begin
  if p_to <= p_from then
    return 0;
  end if;

  insert into x_ad_campaigns (campaign_id, account_id, account_name, account_code, name)
  select
    c.value ->> 'campaign_id',
    p_account_id,
    c.value ->> 'account_name',
    nullif(c.value ->> 'account_code', ''),
    coalesce(c.value ->> 'name', '')
  from jsonb_array_elements(p_campaigns) as c
  on conflict (campaign_id) do update
    set account_name = excluded.account_name,
        account_code = coalesce(excluded.account_code, x_ad_campaigns.account_code),
        name = coalesce(nullif(excluded.name, ''), x_ad_campaigns.name),
        updated_at = now();

  delete from x_ad_campaign_hourly as h
   using x_ad_campaigns as c
   where c.campaign_id = h.campaign_id
     and c.account_id = p_account_id
     and h.day + h.hour * interval '1 hour' >= p_from
     and h.day + h.hour * interval '1 hour' < p_to;

  insert into x_ad_campaign_hourly (
    campaign_id, day, hour, spend_jpy, impressions, clicks, url_clicks, conversions
  )
  select
    r.value ->> 'campaign_id',
    (r.value ->> 'day')::date,
    (r.value ->> 'hour')::smallint,
    coalesce((r.value ->> 'spend')::numeric(12, 2), 0),
    coalesce((r.value ->> 'impressions')::integer, 0),
    coalesce((r.value ->> 'clicks')::integer, 0),
    coalesce((r.value ->> 'url_clicks')::integer, 0),
    coalesce(r.value -> 'conversions', '{}'::jsonb)
  from jsonb_array_elements(p_rows) as r
  where (r.value ->> 'day')::date + (r.value ->> 'hour')::integer * interval '1 hour' >= p_from
    and (r.value ->> 'day')::date + (r.value ->> 'hour')::integer * interval '1 hour' < p_to;
  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;

revoke all on function public.x_ad_campaign_stats_replace(text, jsonb, jsonb, timestamp, timestamp)
from public, anon, authenticated;
grant execute on function public.x_ad_campaign_stats_replace(text, jsonb, jsonb, timestamp, timestamp)
to service_role;

commit;
