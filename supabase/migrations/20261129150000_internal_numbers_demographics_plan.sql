-- 「属性」の集計 (internal_numbers_demographics) を、期間の長さに関係なく速く終わるようにする。
--
-- 2026-11-29 に本番で測ったら、1 日分 0.7 秒・2 日分 2.7 秒・3 日分 5.7 秒・4 日分 11.4 秒と、
-- 人数の 2 乗で遅くなり、6 日分では 1.0 秒に戻った。2〜5 日分のときだけ、購入・友達の回答との
-- 結合が「診断した人 1 人ごとに、相手を端から突き合わせる」形 (nested loop) の実行計画に
-- なっていたとみられる (実行計画そのものは見ていない。所要時間からの推測)。
--
-- 関数の中だけ nested loop を使わせない設定を足す。集計の中身・返す形は変えない。
-- 診断した人の読み出しは結合ではないので、これまでどおり日時の索引を使う。

begin;

create or replace function public.internal_numbers_demographics(
  p_from date,
  p_to date,
  p_locale text default 'ja'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '25s'
-- 冒頭の説明を参照。結合を、行ごとの突き合わせ (nested loop) にさせない。
set enable_nestloop = off
as $function$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_cells jsonb;
begin
  if p_locale is null or p_locale not in ('ja', 'ko', 'en', 'id') then
    raise exception 'invalid locale' using errcode = '22023';
  end if;
  -- 1 回に数えるのは 31 日分まで。
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 30 then
    raise exception 'invalid range' using errcode = '22023';
  end if;

  v_start := p_from::timestamp at time zone 'Asia/Tokyo';
  v_end := (p_to + 1)::timestamp at time zone 'Asia/Tokyo';

  with diagnosers as (
    select
      u.id,
      case
        when s.source = 'x' then 'x'
        when s.source = 'tiktok' then 'tiktok'
        when u.source_user_id is not null then 'friend'
        when s.source in ('google', 'yahoo', 'bing') then 'search'
        when s.source = '' then 'direct'
        else 'other'
      end as source,
      case
        when s.source = 'x'
          then left(lower(btrim(coalesce(u.acquisition_campaign, ''))), 60)
        else ''
      end as campaign
    from users as u
    cross join lateral (
      select lower(btrim(coalesce(u.acquisition_source, ''))) as source
    ) as s
    where u.acquisition_locale = p_locale
      and u.diagnosis_completed_at >= v_start
      and u.diagnosis_completed_at < v_end
  ),
  paid as (
    select
      p.user_id,
      sum(greatest(p.amount_jpy - greatest(coalesce(p.amount_refunded_minor, 0), 0), 0))::bigint as net,
      bool_or(
        coalesce(nullif(p.metadata ->> 'product', ''), p.payment_kind, '') = 'full_access'
      ) as bought_full
    from payment_history as p
    join diagnosers as d on d.id = p.user_id
    where p.status in ('completed', 'refunded')
      and p.stripe_session_id not like 'cs\_test\_%'
      and lower(coalesce(p.currency, 'jpy')) = 'jpy'
    group by p.user_id
  ),
  answered as (
    select fa.user_id, count(*)::integer as answers
    from friend_answers as fa
    join diagnosers as d on d.id = fa.user_id
    group by fa.user_id
  ),
  cells as (
    select
      -- アプリが決めた選択肢だけを通す。それ以外と未回答は ''。
      case
        when dm.age_group in ('10s', '20s_early', '20s_late', '30s', '40s', '50s_plus')
          then dm.age_group
        else ''
      end as age,
      case
        when dm.gender in ('female', 'male', 'other') then dm.gender
        else ''
      end as gender,
      d.source,
      d.campaign,
      count(*)::integer as diagnosers,
      count(paid.user_id)::integer as purchasers,
      (count(*) filter (where paid.bought_full))::integer as purchasers_full,
      coalesce(sum(paid.net), 0)::bigint as net,
      count(answered.user_id)::integer as friend_owners,
      (count(*) filter (where answered.answers >= 2))::integer as friend_owners_2
    from diagnosers as d
    left join user_demographics as dm on dm.user_id = d.id
    left join paid on paid.user_id = d.id
    left join answered on answered.user_id = d.id
    group by 1, 2, 3, 4
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'age', c.age,
        'gender', c.gender,
        'source', c.source,
        'campaign', c.campaign,
        'diagnosers', c.diagnosers,
        'purchasers', c.purchasers,
        'purchasers_full', c.purchasers_full,
        'net', c.net,
        'friend_owners', c.friend_owners,
        'friend_owners_2', c.friend_owners_2
      )
      order by c.diagnosers desc, c.source, c.campaign, c.age, c.gender
    ),
    '[]'::jsonb
  )
  into v_cells
  from cells as c;

  return jsonb_build_object('from', p_from, 'to', p_to, 'cells', v_cells);
end;
$function$;

revoke all on function public.internal_numbers_demographics(date, date, text)
  from public, anon, authenticated;
grant execute on function public.internal_numbers_demographics(date, date, text)
  to service_role;

commit;
