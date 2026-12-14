-- 読み取り専用。初回配信の翌日 00:00 JST から丸7日間を固定し、終了30分後から集計する。
-- 同じ一括送信のイベントは created_at が等しい。初回表示と同時刻の操作も含める。
with launch as (
  select date_trunc('day', min(created_at) at time zone 'Asia/Tokyo') + interval '1 day' as start_jst
  from public.events
  where locale = 'ja' and event_name = 'top_viewed'
    and metadata->>'top_design_test' = 'ja_top_design_v1_20261215'
), bounds as (
  select start_jst at time zone 'Asia/Tokyo' as t0,
         (start_jst + interval '7 days') at time zone 'Asia/Tokyo' as t1
  from launch
), visits as (
  select session_id, min(created_at) as viewed,
         min(metadata->>'top_design_group') as arm,
         (array_agg(metadata order by created_at))[1] as first_view
  from public.events cross join bounds
  where locale = 'ja' and event_name = 'top_viewed' and session_id is not null
    and metadata->>'top_design_test' = 'ja_top_design_v1_20261215'
    and metadata->>'top_design_group' in ('a','b')
    and created_at >= t0 and created_at < t1
    and now() >= t1 + interval '30 minutes'
  group by session_id
  having count(distinct metadata->>'top_design_group') = 1
), outcomes as (
  select v.session_id, v.arm, v.first_view->>'top_viewport' as viewport,
         coalesce(v.first_view->>'acqSource','unknown') as source,
         coalesce(v.first_view->>'acqMedium','unknown') as medium,
         count(*) filter (where e.event_name = 'top_cta_clicked'
           and e.metadata->>'top_design_test' = 'ja_top_design_v1_20261215'
           and e.metadata->>'top_design_group' = v.arm) > 0 as clicked,
         count(*) filter (where e.event_name = 'diagnosis_started') > 0 as started,
         count(*) filter (where e.event_name = 'diagnosis_completed') > 0 as completed
  from visits v cross join bounds
  left join public.events e on e.session_id = v.session_id and e.locale = 'ja'
    and e.created_at >= v.viewed and e.created_at < t1 + interval '30 minutes'
    and e.event_name in ('top_cta_clicked','diagnosis_started','diagnosis_completed')
  group by v.session_id, v.arm, v.first_view
)
select (select t0 from bounds) at time zone 'Asia/Tokyo' as start_jst,
       (select t1 from bounds) at time zone 'Asia/Tokyo' as end_exclusive_jst,
       arm, viewport, source, medium, count(*) as visits,
       sum(completed::int) as completions, round(avg(completed::int)*100,2) as completion_pct,
       sum(clicked::int) as clicks, round(avg(clicked::int)*100,2) as click_pct,
       sum(started::int) as starts, round(avg(started::int)*100,2) as start_pct
from outcomes
group by grouping sets ((arm), (arm,viewport), (arm,source,medium), (arm,viewport,source,medium))
order by viewport nulls first, source nulls first, medium nulls first, arm;
