-- 管理画面「広告」のアカウント詳細: X 広告から来て診断した人を、日本時間の 日 × 時間 × キャンペーン
-- (リンクの utm_campaign) で数える (2026-11-30)。
--
-- 数え方は「属性」(internal_numbers_demographics) と同じ:
--   * 診断した人 = users.diagnosis_completed_at が期間内、acquisition_source が x、日本語版
--   * キャンペーン = acquisition_campaign を小文字・前後の空白なし・60 文字まで
--   * 購入・売上・友達の回答は「その人が、いままでに」の数 (テスト決済と日本円以外は除く)
-- 時間は診断を終えた時刻 (日本時間)。広告の表示・クリックの時刻とは少しずれる。
--
-- 読むだけ。service_role 専用。

begin;

create or replace function public.internal_numbers_ads_site_hourly(
  p_from date,
  p_to date,
  p_campaign text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '25s'
-- 属性の集計と同じく、結合を行ごとの突き合わせ (nested loop) にさせない
-- (20261129150000 の説明を参照)。
set enable_nestloop = off
as $function$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_campaign text := nullif(left(lower(btrim(coalesce(p_campaign, ''))), 60), '');
  v_cells jsonb;
begin
  -- 1 回に数えるのは 14 日分まで。
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 13 then
    raise exception 'invalid range' using errcode = '22023';
  end if;
  v_start := p_from::timestamp at time zone 'Asia/Tokyo';
  v_end := (p_to + 1)::timestamp at time zone 'Asia/Tokyo';

  with diagnosers as (
    select
      u.id,
      (u.diagnosis_completed_at at time zone 'Asia/Tokyo')::date as day,
      extract(hour from u.diagnosis_completed_at at time zone 'Asia/Tokyo')::integer as hour,
      left(lower(btrim(coalesce(u.acquisition_campaign, ''))), 60) as campaign
    from users as u
    where u.acquisition_locale = 'ja'
      and lower(btrim(coalesce(u.acquisition_source, ''))) = 'x'
      and u.diagnosis_completed_at >= v_start
      and u.diagnosis_completed_at < v_end
  ),
  picked as (
    select d.*
    from diagnosers as d
    where v_campaign is null or d.campaign = v_campaign
  ),
  paid as (
    select
      p.user_id,
      sum(greatest(p.amount_jpy - greatest(coalesce(p.amount_refunded_minor, 0), 0), 0))::bigint as net,
      bool_or(
        coalesce(nullif(p.metadata ->> 'product', ''), p.payment_kind, '') = 'full_access'
      ) as bought_full
    from payment_history as p
    join picked as d on d.id = p.user_id
    where p.status in ('completed', 'refunded')
      and p.stripe_session_id not like 'cs\_test\_%'
      and lower(coalesce(p.currency, 'jpy')) = 'jpy'
    group by p.user_id
  ),
  answered as (
    select fa.user_id
    from friend_answers as fa
    join picked as d on d.id = fa.user_id
    group by fa.user_id
  ),
  ages as (
    select dm.user_id, dm.age_group
    from user_demographics as dm
    join picked as d on d.id = dm.user_id
  ),
  cells as (
    select
      d.day,
      d.hour,
      d.campaign,
      count(*)::integer as diagnosers,
      (count(*) filter (where paid.bought_full))::integer as purchasers_full,
      coalesce(sum(paid.net), 0)::bigint as net,
      count(answered.user_id)::integer as friend_owners,
      (count(*) filter (
        where ages.age_group in ('10s', '20s_early', '20s_late', '30s', '40s', '50s_plus')
      ))::integer as answered,
      (count(*) filter (where ages.age_group in ('20s_early', '20s_late')))::integer as twenties
    from picked as d
    left join paid on paid.user_id = d.id
    left join answered on answered.user_id = d.id
    left join ages on ages.user_id = d.id
    group by 1, 2, 3
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'day', c.day,
        'hour', c.hour,
        'campaign', c.campaign,
        'diagnosers', c.diagnosers,
        'purchasers_full', c.purchasers_full,
        'net', c.net,
        'friend_owners', c.friend_owners,
        'answered', c.answered,
        'twenties', c.twenties
      )
      order by c.day, c.hour, c.campaign
    ),
    '[]'::jsonb
  )
  into v_cells
  from cells as c;

  return jsonb_build_object('from', p_from, 'to', p_to, 'cells', v_cells);
end;
$function$;

revoke all on function public.internal_numbers_ads_site_hourly(date, date, text)
  from public, anon, authenticated;
grant execute on function public.internal_numbers_ads_site_hourly(date, date, text)
  to service_role;

commit;
