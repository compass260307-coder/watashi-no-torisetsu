-- 社内向け数値画面の「属性」(/internal/numbers/demographics)。
--
-- 期間内に診断した人を、年代 × 性別 × 流入 × キャンペーンで分け、それぞれの人数・購入者・
-- 純売上・友達の回答をもらった人数を返す。画面は、この細かい升目を年代別・性別・流入別に
-- 足し直して見せる (升目は多くても数百行)。
--
--   * 年代・性別は、診断の最後に任意で聞いた答え (user_demographics、2026-11-25 から)。
--     答えていない人・行が無い人は '' (未回答)。
--   * 購入・友達の回答は「その期間に診断した人が、いままでに」の数 (流入元の表と同じ数え方)。
--     新しい日ほど、あとから増える。
--   * 流入の分け方: x / tiktok (流入元がその媒体 = 数値画面の「広告」と同じ) /
--     friend (招待から来た人 = source_user_id がある) / search / direct (空欄) / other。
--   * キャンペーンは X 広告の人だけ。それ以外は ''。
--
-- 読むだけで、何も保存しない。service_role 専用。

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
