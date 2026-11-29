-- 数値画面が「更新中」のまま数字が出なくなる不具合の修正 (2026-11-30)。
--
-- 起きたこと: 2026-11-29 22:46 から、今日の数字 (/api/internal/numbers) が毎回 25 秒で
-- 時間切れ (57014) か、ロック待ちの打ち切り (55P03) になった。終わった日 (11/27, 11/28) は
-- 0.3 秒で返り、11/29 を数える呼び出しだけが失敗していた。
--
-- 仕組みの穴: metrics_refresh_events は 1 時間分ずつ数え、途中で止めて保存できるのは
-- 「1 時間分を数え終えた境目」だけだった。1 時間分の集計が 1 回で 25 秒を超えると、
-- 呼び出し全体が取り消されて何も保存されず、次の呼び出しも同じ 1 時間を最初から
-- 数え直して、また時間切れになる (ずっと抜けられない)。同じ日を数える呼び出しは
-- 順番待ちのロックを取るため、待たされた側はロック待ちで打ち切られる。
--
-- 直し方: 1 時間の中を 10 分ずつ数え、10 分ごとの境目でも止めて保存できるようにする。
-- 1 時間分の表 (metrics_event_hourly) の形は変えない。10 分ぶんの件数は、その時間の行に
-- 足し込む。途中で止めた日の続きは、止めた 10 分の境目から数える (その時間の行は消さない)。
-- あわせて、画面からの呼び出し (予算を指定しない呼び出し) は、呼び出し全体の経過が
-- 12 秒を超えたら、次の境目で止める (時間切れで全部取り消されるより、途中まで残す)。
-- 定期実行 (metrics_nightly_step) は予算を指定して呼ぶので、これまでどおり最後まで数える。
-- 指定した日 (JST) のイベント集計を「今」まで追いつかせる。
-- 戻り値は、どこまで数えたか (時間の上限で途中までのこともある)。未来の日は null。
create or replace function public.metrics_refresh_events(p_day date)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $function$
declare
  -- 旧 /api/metrics/dashboard-aux (kind=funnel) と同じイベント。
  c_names constant text[] := array[
    'page_view', 'landing_view', 'diagnosis_started', 'diagnosis_completed',
    'share_clicked', 'share_click', 'share_completed', 'share_success',
    'share_link_opened', 'friend_answer_started', 'friend_answer_completed',
    'friend_v2_started', 'friend_v2_completed', 'friend_invite_clicked',
    'tako_invite_ui_shown', 'tako_viewed', 'friend_share_clicked',
    'friend_link_copied', 'result_viewed', 'result_revisited',
    'friend_to_diagnosis_clicked', 'friend_v2_self_cta_clicked',
    'friend_landing_viewed', 'share_landing_viewed', 'paywall_scroll_clicked',
    'hoshiyomi_page_viewed', 'paywall_viewed', 'paywall_plan_viewed',
    'purchase_cta_clicked', 'checkout_requested', 'checkout_session_created',
    'purchase_completed', 'unmei_lp_view', 'unmei_purchase_start',
    'unmei_purchase_complete', 'line_follow', 'line_unfollow',
    'line_message_received', 'line_alice_plus_subscribed',
    'line_alice_plus_cancelled'
  ];
  -- セッション数 (重複を除いた数) まで持つイベント。
  c_session_names constant text[] := array[
    'diagnosis_started', 'diagnosis_completed', 'paywall_viewed',
    'purchase_cta_clicked', 'checkout_session_created', 'purchase_completed'
  ];
  c_locales constant text[] := array['ja', 'ko', 'en', 'id'];
  v_started timestamptz := clock_timestamp();
  v_now timestamptz;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_through timestamptz;
  v_was_partial boolean;
  v_from timestamptz;
  v_to timestamptz;
  v_cursor timestamptz;
  v_chunk_end timestamptz;
  v_done_through timestamptz;
  v_budget interval;
  v_rows bigint;
  -- 1 回に数える幅。1 時間分の表の行には、この幅ずつ足し込む。
  c_step constant interval := interval '10 minutes';
  v_hour timestamptz;
  -- 画面からの呼び出し (予算の指定なし) だけ、呼び出し全体の経過でも止める。
  v_guard_statement boolean;
begin
  if p_day is null then
    return null;
  end if;

  v_day_start := p_day::timestamp at time zone 'Asia/Tokyo';
  v_day_end := v_day_start + interval '1 day';
  if v_day_start > v_started then
    return null;
  end if;

  -- 同じ日を同時に数えない。待たされた側は、先に終わった結果をそのまま使う。
  perform pg_advisory_xact_lock(
    hashtext('metrics_refresh_events'),
    p_day - date '2000-01-01'
  );
  v_now := clock_timestamp();

  select d.computed_through, d.is_partial
    into v_through, v_was_partial
    from metrics_event_days as d
   where d.day = p_day;

  -- 日が終わって 5 分以上あとに数え終えた日は確定。直前に数えたばかりなら数え直さない。
  if v_through is not null and not v_was_partial and (
    v_through >= v_day_end + interval '5 minutes'
    or v_through > v_now - interval '3 seconds'
  ) then
    return v_through;
  end if;

  v_to := least(v_now, v_day_end);
  v_from := case
    when v_through is null then v_day_start
    -- 前回は途中 (10 分の境目) で止まっている。その続きから数える。その時間の行は、
    -- 境目までの件数が入っているので消さずに足し込む (旧版は 1 時間の境目で止めていた)。
    when v_was_partial then least(v_through, v_day_end)
    -- 前回はその時点の「今」まで数えた。5 分手前を含む時間枠の頭から数え直す。
    -- 記録の反映が数秒遅れたイベントも、次の更新で拾える。
    else greatest(
      v_day_start,
      date_bin(
        interval '1 hour',
        least(v_through, v_day_end) - interval '5 minutes',
        v_day_start
      )
    )
  end;

  -- 1 回の呼び出しで使う時間の上限。古い日のイベントは DB のキャッシュに載って
  -- おらず、1 日分を初めて読むと 1 分かかることがある (2026-11-22 本番で 64 秒)。
  -- API からの呼び出しは制限時間で打ち切られるので、10 分ずつ数えて、上限を
  -- 超えたら途中まで保存して返す。続きは次の呼び出しが数える。
  v_guard_statement :=
    nullif(current_setting('metrics.refresh_budget_ms', true), '') is null;
  v_budget := make_interval(
    secs => coalesce(
      nullif(current_setting('metrics.refresh_budget_ms', true), '')::numeric,
      2000
    ) / 1000.0
  );

  v_cursor := v_from;
  while v_cursor < v_to loop
    v_hour := date_bin(interval '1 hour', v_cursor, v_day_start);
    v_chunk_end := least(v_cursor + c_step, v_hour + interval '1 hour', v_to);

    -- 時間の頭から数えるときだけ、その時間の行を消して数え直す。
    if v_cursor = v_hour then
      delete from metrics_event_hourly as h
       where h.hour_start = v_hour;
    end if;

    with facts as materialized (
      select
        e.created_at,
        e.event_name,
        coalesce(
          nullif(e.locale, ''),
          nullif(e.metadata ->> 'locale', ''),
          (
            select u.acquisition_locale
              from users as u
             where u.owner_token = e.owner_token
             limit 1
          ),
          'unknown'
        ) as raw_locale,
        metrics_label(coalesce(
          nullif(e.metadata ->> 'page', ''),
          nullif(e.metadata ->> 'path', ''),
          nullif(e.metadata ->> 'surface', '')
        )) as page,
        metrics_label(coalesce(
          nullif(e.metadata ->> 'placement', ''),
          nullif(e.metadata ->> 'source', '')
        )) as placement,
        metrics_label(e.metadata ->> 'product') as product,
        metrics_label(e.metadata ->> 'return_to') as return_to,
        case
          when nullif(e.session_id, '') is not null then 'session:' || e.session_id
          when nullif(e.owner_token, '') is not null then 'owner:' || e.owner_token
        end as session_key
      from events as e
      where e.created_at >= v_cursor
        and e.created_at < v_chunk_end
        and e.event_name = any (c_names)
    ),
    labelled as (
      select
        f.*,
        case when f.raw_locale = any (c_locales) then f.raw_locale else 'unknown' end
          as locale
      from facts as f
    ),
    hourly as (
      insert into metrics_event_hourly (
        hour_start, locale, event_name, page, placement, product, return_to,
        event_count
      )
      select
        v_hour,
        l.locale, l.event_name, l.page, l.placement, l.product, l.return_to,
        count(*)::integer
      from labelled as l
      group by 2, 3, 4, 5, 6, 7
      -- 同じ時間の前の 10 分ぶんの行があれば、件数を足し込む。
      on conflict (hour_start, locale, event_name, page, placement, product, return_to)
      do update set event_count = metrics_event_hourly.event_count + excluded.event_count
      returning 1
    ),
    seen as (
      insert into metrics_event_session_seen (day, locale, event_name, session_hash)
      select distinct p_day, l.locale, l.event_name, md5(l.session_key)::uuid
      from labelled as l
      where l.event_name = any (c_session_names)
        and l.session_key is not null
      on conflict do nothing
      returning 1
    )
    -- 2 つの挿入は WITH の中で必ず実行される。件数そのものは使わない。
    select (select count(*) from hourly) + (select count(*) from seen)
      into v_rows;

    v_cursor := v_chunk_end;
    exit when v_cursor >= v_to;
    -- 途中で止めるのは、5 分以上前に終わった 10 分の境目だけ。続きは境目から数え直さずに
    -- 進むので、反映が遅れたイベントを取りこぼさないよう、直近の枠では止めない。
    -- 画面からの呼び出しは、呼び出し全体 (API の 1 回) が 12 秒を超えても止める
    -- (同じ呼び出しで比較日も数え、そのあと数字をまとめるため。制限は 25 秒)。
    exit when (
        clock_timestamp() - v_started > v_budget
        or (v_guard_statement
            and clock_timestamp() - statement_timestamp() > interval '12 seconds')
      )
      and v_cursor <= v_now - interval '5 minutes';
  end loop;

  -- 最後まで数えたら「今」まで、途中で止めたら数え終えた 10 分の境目までを記録する。
  v_was_partial := v_cursor < v_to;
  v_done_through := case when v_was_partial then v_cursor else v_now end;

  -- この日のセッション数を、控えから数え直して置き換える。
  delete from metrics_funnel_daily as d where d.day = p_day;

  insert into metrics_funnel_daily (day, locale, event_name, sessions)
  select p_day, s.locale, s.event_name, count(*)::integer
    from metrics_event_session_seen as s
   where s.day = p_day
   group by s.locale, s.event_name;

  -- 同じ日のうちに診断を始めて、完了までしたセッション。
  insert into metrics_funnel_daily (day, locale, event_name, sessions)
  select p_day, a.locale, 'diagnosis_started_and_completed', count(*)::integer
    from metrics_event_session_seen as a
    join metrics_event_session_seen as b
      on b.day = a.day
     and b.locale = a.locale
     and b.session_hash = a.session_hash
     and b.event_name = 'diagnosis_completed'
   where a.day = p_day
     and a.event_name = 'diagnosis_started'
   group by a.locale;

  delete from metrics_event_session_seen as s
   where s.day < (v_now at time zone 'Asia/Tokyo')::date - 14;

  insert into metrics_event_days as d (
    day, computed_through, computed_at, last_duration_ms, is_partial
  )
  values (
    p_day,
    v_done_through,
    clock_timestamp(),
    (extract(epoch from clock_timestamp() - v_started) * 1000)::integer,
    v_was_partial
  )
  on conflict (day) do update
    set computed_through = excluded.computed_through,
        computed_at = excluded.computed_at,
        last_duration_ms = excluded.last_duration_ms,
        is_partial = excluded.is_partial;

  return v_done_through;
end;
$function$;

revoke all on function public.metrics_refresh_events(date)
  from public, anon, authenticated;
grant execute on function public.metrics_refresh_events(date) to service_role;
