-- 社内向け数値画面の「属性」: 終わった日の升目を控えておき、長い期間でもすぐ出るようにする。
--
-- 2026-11-29 に本番で測ったら、直近 10 日分は 2〜5 秒で数え終わるが、12 日より古い日を含むと
-- 25 秒の制限を超えた (古い診断者の行は読み出しが遅い。「月の推移」の古い日と同じ制約)。
--
--   * 今日〜7 日前 (8 日分) は、これまでどおり元の表から数える (購入・友達の回答がまだ増える間)。
--   * それより前の日は、控え (metrics_demographics_days) から出す。控えは、定期実行
--     (毎時 40 分の metrics_nightly_run) が、その日が上の 8 日間を出たあとに 1 回だけ作る。
--     控えた日の数字は、その時点 (診断から 8 日後) のまま動かない。
--   * 控えがまだ無い古い日は、その場で元の表から数える (定期実行が止まっていたときの保険)。
--
-- 数え方と、画面が受け取る形は変えない。定期実行の回数も増やさない (仕事を 1 つ足すだけ)。

begin;

-- 属性の升目の控え。1 日 × 言語で 1 行。cells は internal_numbers_demographics の cells と同じ形。
create table if not exists public.metrics_demographics_days (
  day date not null,
  locale text not null,
  cells jsonb not null,
  computed_at timestamptz not null default now(),
  primary key (day, locale)
);

alter table public.metrics_demographics_days enable row level security;
revoke all on table public.metrics_demographics_days from public, anon, authenticated;
grant select, insert, update, delete on table public.metrics_demographics_days to service_role;

-- 期間内 (JST、両端を含む) に診断した人の升目を、元の表から数える。数え方は
-- 20261129130000 のまま。結合を行ごとの突き合わせ (nested loop) にさせない設定も
-- 20261129150000 のまま。
create or replace function public.internal_numbers_demographics_cells(
  p_from date,
  p_to date,
  p_locale text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set enable_nestloop = off
as $function$
declare
  v_start timestamptz := p_from::timestamp at time zone 'Asia/Tokyo';
  v_end timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Tokyo';
  v_cells jsonb;
begin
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

  return v_cells;
end;
$function$;

revoke all on function public.internal_numbers_demographics_cells(date, date, text)
  from public, anon, authenticated;

-- 1 日分の升目を数えて控える。かかった時間 (ミリ秒) を返す。
create or replace function public.metrics_demographics_snapshot_day(
  p_day date,
  p_locale text
)
returns integer
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $function$
declare
  v_started timestamptz := clock_timestamp();
  v_cells jsonb;
begin
  v_cells := internal_numbers_demographics_cells(p_day, p_day, p_locale);
  insert into metrics_demographics_days as s (day, locale, cells, computed_at)
  values (p_day, p_locale, v_cells, clock_timestamp())
  on conflict (day, locale) do update
    set cells = excluded.cells,
        computed_at = excluded.computed_at;
  return (extract(epoch from clock_timestamp() - v_started) * 1000)::integer;
end;
$function$;

revoke all on function public.metrics_demographics_snapshot_day(date, text)
  from public, anon, authenticated;

-- 次に控える日。8 日前から古いほうへ見て、控えがまだ無い最初の日 (無ければ null)。
-- さかのぼるのは 38 日前までで、年代・性別が 1 日分そろう 2026-11-26 より前は控えない。
create or replace function public.metrics_demographics_next_day(
  p_today date,
  p_locale text,
  p_skip text[] default '{}'
)
returns date
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select d::date
    from generate_series(
      (p_today - 8)::timestamp,
      greatest(p_today - 38, date '2026-11-26')::timestamp,
      interval '-1 day'
    ) as d
   where not (('demographics:' || d::date) = any (p_skip))
     and not exists (
       select 1 from metrics_demographics_days as s
        where s.day = d::date
          and s.locale = p_locale
     )
   order by d desc
   limit 1;
$function$;

revoke all on function public.metrics_demographics_next_day(date, text, text[])
  from public, anon, authenticated;

-- 画面が呼ぶ入口の中身。p_today を渡せる形にしてある (試験で「今日」を決められるように)。
create or replace function public.internal_numbers_demographics_at(
  p_from date,
  p_to date,
  p_locale text,
  p_today date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
declare
  -- この日以降は、元の表から数える。
  v_live_from date := p_today - 7;
  v_live jsonb := '[]'::jsonb;
  v_day date;
  v_cells jsonb;
begin
  if p_locale is null or p_locale not in ('ja', 'ko', 'en', 'id') then
    raise exception 'invalid locale' using errcode = '22023';
  end if;
  -- 1 回に数えるのは 31 日分まで。
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 30 then
    raise exception 'invalid range' using errcode = '22023';
  end if;

  if p_to >= v_live_from then
    v_live := internal_numbers_demographics_cells(
      greatest(p_from, v_live_from), p_to, p_locale
    );
  end if;

  -- 控えがまだ無い古い日は、その場で数える (控えには残さない。残すのは定期実行)。
  for v_day in
    select d::date
      from generate_series(
        p_from::timestamp, least(p_to, v_live_from - 1)::timestamp, interval '1 day'
      ) as d
     where not exists (
       select 1 from metrics_demographics_days as s
        where s.day = d::date
          and s.locale = p_locale
     )
     order by d
  loop
    v_live := v_live || internal_numbers_demographics_cells(v_day, v_day, p_locale);
  end loop;

  -- 控えの升目と、いま数えた升目を、同じ升 (年代 × 性別 × 流入 × キャンペーン) どうしで足す。
  with parts as (
    select c.value as cell
      from metrics_demographics_days as s
      cross join lateral jsonb_array_elements(s.cells) as c
     where s.locale = p_locale
       and s.day >= p_from
       and s.day <= least(p_to, v_live_from - 1)
    union all
    select c.value
      from jsonb_array_elements(v_live) as c
  ),
  cells as (
    select
      p.cell ->> 'age' as age,
      p.cell ->> 'gender' as gender,
      p.cell ->> 'source' as source,
      p.cell ->> 'campaign' as campaign,
      sum((p.cell ->> 'diagnosers')::integer)::integer as diagnosers,
      sum((p.cell ->> 'purchasers')::integer)::integer as purchasers,
      sum((p.cell ->> 'purchasers_full')::integer)::integer as purchasers_full,
      sum((p.cell ->> 'net')::bigint)::bigint as net,
      sum((p.cell ->> 'friend_owners')::integer)::integer as friend_owners,
      sum((p.cell ->> 'friend_owners_2')::integer)::integer as friend_owners_2
    from parts as p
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

revoke all on function public.internal_numbers_demographics_at(date, date, text, date)
  from public, anon, authenticated;

-- 画面が呼ぶ入口 (名前・引数・返す形は 20261129130000 のまま)。
create or replace function public.internal_numbers_demographics(
  p_from date,
  p_to date,
  p_locale text default 'ja'
)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
set statement_timeout = '25s'
as $function$
  select internal_numbers_demographics_at(
    p_from, p_to, p_locale, (clock_timestamp() at time zone 'Asia/Tokyo')::date
  );
$function$;

revoke all on function public.internal_numbers_demographics(date, date, text)
  from public, anon, authenticated;
grant execute on function public.internal_numbers_demographics(date, date, text)
  to service_role;

-- 定期実行の 1 単位。20261123210000 の定義に、3 つ目の仕事 (属性の控え) を足しただけ。
-- 1・2 の中身は変えていない。
create or replace function public.metrics_nightly_step(p_skip text[] default '{}')
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $function$
declare
  c_locale constant text := 'ja';
  v_today date := (clock_timestamp() at time zone 'Asia/Tokyo')::date;
  v_today_start timestamptz := v_today::timestamp at time zone 'Asia/Tokyo';
  v_day date;
  v_t timestamptz := clock_timestamp();
begin
  -- 1. イベント (ファネル)。前日だけ (過去の日はさかのぼらない。古い日は元のイベントの行数が多く、まとめて読むと DB の負荷になる)。
  select d::date
    into v_day
    from generate_series(v_today - 1, v_today - 1, interval '-1 day') as d
   where not (('events:' || d::date) = any (p_skip))
     and not exists (
       select 1 from metrics_event_days as e
        where e.day = d::date
          and not e.is_partial
          and e.computed_through >= (d::date::timestamp at time zone 'Asia/Tokyo')
                                    + interval '1 day 5 minutes'
     )
   order by d desc
   limit 1;

  if v_day is not null then
    begin
      -- 14 日より前の日は、セッションの控え (metrics_event_session_seen) が消えている。
      -- 途中から続きを数えるとセッション数が足りなくなるので、最初から数え直す。
      if v_day < v_today - 13 then
        delete from metrics_event_days where day = v_day;
        delete from metrics_event_session_seen where day = v_day;
      end if;
      -- 1 回の呼び出しで最後まで数えさせる (既定は 2 秒で区切る)。
      perform set_config('metrics.refresh_budget_ms', '3600000', true);
      perform metrics_refresh_events(v_day);
      return jsonb_build_object(
        'kind', 'events', 'day', v_day,
        'ms', (extract(epoch from clock_timestamp() - v_t) * 1000)::integer
      );
    exception when others then
      return jsonb_build_object(
        'kind', 'events', 'day', v_day, 'code', sqlstate, 'message', sqlerrm
      );
    end;
  end if;

  -- 2. 控え。
  select t.day
    into v_day
    from (
      -- 前日〜7 日前 (友達診断・シェアがまだ動く): 今日まだ数え直していなければ。
      select d::date as day, 0 as priority
        from generate_series(v_today - 1, v_today - 7, interval '-1 day') as d
      union all
      -- 32 日前: シェアの集計期間 (31 日) が終わったあと 1 回。
      select v_today - 32, 1
    ) as t
    left join metrics_day_snapshots as s
      on s.day = t.day and s.locale = c_locale
   where t.day >= date '2026-01-01'
     and not (('snapshot:' || t.day) = any (p_skip))
     and (
       s.day is null
       or (t.priority = 0 and s.computed_at < v_today_start)
       or (t.priority = 1
           and s.computed_at < (t.day::timestamp at time zone 'Asia/Tokyo') + interval '32 days')
     )
   order by t.priority, t.day desc
   limit 1;

  if v_day is not null then
    begin
      return jsonb_build_object(
        'kind', 'snapshot', 'day', v_day,
        'ms', metrics_snapshot_day(v_day, c_locale)
      );
    exception when others then
      return jsonb_build_object(
        'kind', 'snapshot', 'day', v_day, 'code', sqlstate, 'message', sqlerrm
      );
    end;
  end if;

  -- 3. 属性 (年代・性別) の控え。元の表から数える期間 (今日〜7 日前) を出た日を、1 日ずつ控える。
  v_day := metrics_demographics_next_day(v_today, c_locale, p_skip);

  if v_day is not null then
    begin
      return jsonb_build_object(
        'kind', 'demographics', 'day', v_day,
        'ms', metrics_demographics_snapshot_day(v_day, c_locale)
      );
    exception when others then
      return jsonb_build_object(
        'kind', 'demographics', 'day', v_day, 'code', sqlstate, 'message', sqlerrm
      );
    end;
  end if;

  return null;
end;
$function$;

revoke all on function public.metrics_nightly_step(text[]) from public, anon, authenticated;

commit;
