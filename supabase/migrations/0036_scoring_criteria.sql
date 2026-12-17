-- =============================================================================
-- 0036_scoring_criteria.sql — themes in Settings really drive scoring, and every
-- score says which criteria it was made with
-- =============================================================================
--
-- Reported by Gabriele (Tecnoalimenti) on 2026-12-15: "theme changes do not
-- appear to affect the rating". Confirmed read-only on 2026-12-16: every score
-- since 2026-09-03 was made under request 72406b33 and its six September themes,
-- although Settings had said "soil, regenerative" since 2026-12-14. A new post is
-- enqueued under the ACTIVE request by trigger (0005), "Score all" only drains the
-- queue (score-worker), and the only code that compared the request with Settings
-- was queue_scoring (0031), reachable in the new layout only through Advanced.
--
-- What this migration adds, as asked by the operator on 2026-12-17:
--
-- 1. THEME DESCRIPTIONS. scoring_themes.description: free text the editor writes
--    under each theme ("what counts for this theme"). It is part of the theme
--    snapshot only when set, so a theme without one renders and hashes exactly
--    as before.
--
-- 2. SCORING CRITERIA. Two scores are comparable only when they were made with
--    the same criteria: the same themes (label and description, any order, case
--    and spacing ignored), the same editorial domain, the same model snapshot and
--    the same prompt version. The pass mark is NOT part of it: it decides where
--    the line is drawn, not what a score is. scoring_editorial_key() fingerprints
--    the part the editor controls; the engine (model + prompt version) is
--    compared beside it, so the screen can say WHAT differs.
--    scoring_results already keeps the exact config_snapshot, model and prompt
--    version of every score, and is append-only (951 results for 703 posts on
--    2026-12-17, none ever deleted). The only addition is the fingerprint itself,
--    as a generated column, so the screens do not recompute it on every load.
--
-- 3. SETTINGS TAKE EFFECT AT ONCE. sync_scoring_criteria() rotates the
--    production request as soon as the criteria differ from the active one, and
--    is called on every Settings save, by queue_scoring and by
--    rescore_scoring_period. New posts are then enqueued under the new criteria.
--
-- 4. SAME CRITERIA, SAME SCORE, NO NEW CALL. The model does not repeat itself
--    exactly (72 one day, 70 the next), so the only way back to the same result
--    is to reuse the stored one. When the criteria change, every post that
--    already has a score made with the new criteria gets that score back as its
--    current one, at no cost. "Use these again" (restore_scoring_criteria) puts
--    an earlier set of criteria back into Settings and does exactly that.
--
-- 5. RE-SCORE A PERIOD. rescore_scoring_period() queues only the posts of the
--    working period whose current score was made with other criteria.
--    read_scoring_jobs gains an optional publication window, as
--    read_anonymize_jobs did in 0035, so those jobs are not stuck behind
--    hundreds of unscored posts from other dates.
--
-- 6. WHAT THE SCREENS READ. current_scoring_criteria(),
--    scoring_status_for_period(), post_scoring_history(),
--    scoring_criteria_history(), preview_scoring_criteria(), plus an optional
--    human name per set of criteria (scoring_criteria_names).
--
-- Nothing here re-scores anything or spends a provider call. Existing scores
-- stay exactly as they are; the screens only learn to say which criteria made
-- them.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Theme descriptions
-- -----------------------------------------------------------------------------
alter table public.scoring_themes
  add column description text
    constraint scoring_themes_description_length
    check (description is null or char_length(description) <= 2000);

comment on column public.scoring_themes.description is
  'Free text the editor writes under a theme: what counts for it. Sent to the scorer with the '
  'theme. Null or blank means none; part of the theme snapshot only when set (0036).';

-- Description only when set: a theme without one produces the same JSON as
-- before, so its snapshot and config_hash do not change because of this column.
create or replace function public.scoring_theme_snapshot()
returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'theme_id', theme_id,
           'label', label,
           'position', position,
           'description', nullif(btrim(description), '')
         )) order by position), '[]'::jsonb)
  from public.scoring_themes where active
$$;

-- Same function as 0019, plus the description. Validation first, as before: a
-- half-applied theme list would be scored against.
create or replace function public.set_scoring_themes(p_themes jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;

  if p_themes is null or jsonb_typeof(p_themes) <> 'array' or jsonb_array_length(p_themes) = 0 then
    raise exception 'themes must be a non-empty array';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_themes) t
    where coalesce(t ->> 'theme_id', '') = '' or coalesce(t ->> 'label', '') = ''
  ) then
    raise exception 'every theme needs a non-empty theme_id and label';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_themes) t
    where char_length(btrim(coalesce(t ->> 'description', ''))) > 2000
  ) then
    raise exception 'a theme description can be at most 2000 characters';
  end if;

  select count(distinct t ->> 'theme_id') into v_count from jsonb_array_elements(p_themes) t;
  if v_count <> jsonb_array_length(p_themes) then
    raise exception 'duplicate theme_id in themes';
  end if;

  select count(distinct t ->> 'label') into v_count from jsonb_array_elements(p_themes) t;
  if v_count <> jsonb_array_length(p_themes) then
    raise exception 'duplicate label in themes';
  end if;

  -- position and label are UNIQUE, so a reorder collides mid-update unless the
  -- existing rows are first moved out of the way.
  update public.scoring_themes set position = -position where position > 0;

  -- A theme sent WITHOUT a "description" key keeps the one it has: a screen
  -- that does not know about descriptions (the Settings screen before 0036, or
  -- anyone not in preview) must not wipe what an editor wrote. Sending the key
  -- with an empty value is how a description is removed.
  insert into public.scoring_themes (theme_id, label, position, active, description)
  select t ->> 'theme_id',
         t ->> 'label',
         (t ->> 'position')::integer,
         coalesce((t ->> 'active')::boolean, true),
         case when t ? 'description' then nullif(btrim(t ->> 'description'), '')
              else (select s.description from public.scoring_themes s where s.theme_id = t ->> 'theme_id') end
  from jsonb_array_elements(p_themes) t
  on conflict (theme_id) do update
    set label = excluded.label,
        position = excluded.position,
        active = excluded.active,
        description = excluded.description;

  -- Themes the operator dropped are retired, never deleted: stored results
  -- reference their theme_ids. Parked after the highest live position (0019).
  update public.scoring_themes s
     set active = false,
         position = r.parked_position
    from (
      select theme_id,
             (select coalesce(max(position), 0) from public.scoring_themes where position > 0)
               + row_number() over (order by position desc) as parked_position
      from public.scoring_themes
      where position < 0
    ) r
   where s.theme_id = r.theme_id;

  if not exists (select 1 from public.scoring_themes where active) then
    raise exception 'at least one theme must stay active';
  end if;

  update public.configurations
     set themes = (
       select coalesce(jsonb_agg(to_jsonb(label) order by position), '[]'::jsonb)
       from public.scoring_themes where active
     ),
     updated_at = now()
   where id = 'default';
end
$$;

comment on function public.set_scoring_themes is
  'Replaces the editable theme list from Settings, descriptions included (0036). Dropped themes '
  'are retired, never deleted. Refreshes configurations.themes, a derived mirror.';


-- -----------------------------------------------------------------------------
-- 2. Criteria fingerprints
-- -----------------------------------------------------------------------------

-- "Soil " and "soil" are the same theme to the editor.
create or replace function public.scoring_norm(p text)
returns text language sql immutable as $$
  select lower(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'))
$$;

-- The themes only: labels and descriptions, sorted, so their order is ignored.
create or replace function public.scoring_themes_key(p_snapshot jsonb)
returns text language sql immutable as $$
  select md5(coalesce((
    select jsonb_agg(jsonb_build_array(public.scoring_norm(t ->> 'label'),
                                       public.scoring_norm(t ->> 'description'))
                     order by public.scoring_norm(t ->> 'label'),
                              public.scoring_norm(t ->> 'description'))
    from jsonb_array_elements(coalesce(p_snapshot -> 'themes', '[]'::jsonb)) t
  ), '[]'::jsonb)::text)
$$;

-- The part of the criteria the editor controls: themes + editorial domain.
-- Not the pass mark, not the theme order, not the model.
create or replace function public.scoring_editorial_key(p_snapshot jsonb)
returns text language sql immutable as $$
  select md5(public.scoring_themes_key(p_snapshot) || '|' ||
             public.scoring_norm(p_snapshot ->> 'editorial_domain'))
$$;

comment on function public.scoring_editorial_key(jsonb) is
  'Fingerprint of the editor-controlled scoring criteria in a config snapshot: themes (label and '
  'description, order/case/spacing ignored) and editorial domain. Two scores are comparable when '
  'this key AND the model snapshot AND the prompt version match (0036).';

-- Theme labels and descriptions of a snapshot, in their own order, for display.
create or replace function public.scoring_snapshot_themes(p_snapshot jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'label', t ->> 'label',
           'description', nullif(btrim(t ->> 'description'), '')
         )) order by (t ->> 'position')::integer nulls last, t ->> 'label'), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_snapshot -> 'themes', '[]'::jsonb)) t
$$;

-- What differs between a score's criteria and the current ones: any of
-- 'themes', 'domain', 'engine'. An empty array means comparable.
create or replace function public.scoring_criteria_differs(
  p_snapshot jsonb, p_prompt_version text, p_model_snapshot text,
  p_current_snapshot jsonb, p_current_prompt_version text, p_current_model_snapshot text
) returns text[] language sql immutable as $$
  select array_remove(array[
    case when public.scoring_themes_key(p_snapshot) <> public.scoring_themes_key(p_current_snapshot)
         then 'themes' end,
    case when public.scoring_norm(p_snapshot ->> 'editorial_domain')
              <> public.scoring_norm(p_current_snapshot ->> 'editorial_domain')
         then 'domain' end,
    case when p_prompt_version is distinct from p_current_prompt_version
           or p_model_snapshot is distinct from p_current_model_snapshot
         then 'engine' end
  ], null)
$$;

-- Stored once per score instead of recomputed on every screen load: with the
-- 73 sources Tecnoalimenti asked for, posts grow about sixfold. A generated
-- column on an append-only table: computed at insert, never updated, and the
-- rewrite here fires no row trigger. If the key functions above ever change,
-- drop and re-add this column so old rows are recomputed.
alter table public.scoring_results
  add column editorial_key text generated always as (public.scoring_editorial_key(config_snapshot)) stored;

create index scoring_results_criteria_idx
  on public.scoring_results (editorial_key, prompt_version, model_snapshot);

comment on column public.scoring_results.editorial_key is
  'scoring_editorial_key(config_snapshot): which editor-controlled criteria (themes + domain) '
  'this score was made with. Generated; see 0036.';

revoke all on function public.scoring_norm(text) from public, anon;
revoke all on function public.scoring_themes_key(jsonb) from public, anon;
revoke all on function public.scoring_editorial_key(jsonb) from public, anon;
revoke all on function public.scoring_snapshot_themes(jsonb) from public, anon;
revoke all on function public.scoring_criteria_differs(jsonb, text, text, jsonb, text, text) from public, anon;
grant execute on function public.scoring_norm(text) to authenticated, service_role;
grant execute on function public.scoring_themes_key(jsonb) to authenticated, service_role;
grant execute on function public.scoring_editorial_key(jsonb) to authenticated, service_role;
grant execute on function public.scoring_snapshot_themes(jsonb) to authenticated, service_role;
grant execute on function public.scoring_criteria_differs(jsonb, text, text, jsonb, text, text) to authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 3. Optional names for a set of criteria
-- -----------------------------------------------------------------------------
-- Keyed by the editorial key, not by request: the same themes used twice are one
-- set of criteria with one name, and a model change does not lose the name.
create table public.scoring_criteria_names (
  editorial_key text primary key check (editorial_key ~ '^[0-9a-f]{32}$'),
  name          text not null check (char_length(btrim(name)) between 1 and 80),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users (id) on delete set null
);

comment on table public.scoring_criteria_names is
  'Optional editor-given name for a set of scoring criteria (themes + domain), keyed by '
  'scoring_editorial_key. Without one the screens show the themes themselves (0036).';

alter table public.scoring_criteria_names enable row level security;

create policy scoring_criteria_names_select_for_editors
  on public.scoring_criteria_names for select to authenticated
  using ((select public.is_editor()));

-- Writes only through set_scoring_criteria_name below.
grant select on public.scoring_criteria_names to authenticated;
grant select, insert, update, delete on public.scoring_criteria_names to service_role;

create or replace function public.set_scoring_criteria_name(p_editorial_key text, p_name text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;
  if p_editorial_key is null or p_editorial_key !~ '^[0-9a-f]{32}$' then
    raise exception 'invalid criteria key';
  end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then
    delete from public.scoring_criteria_names where editorial_key = p_editorial_key;
    return;
  end if;
  if char_length(btrim(p_name)) > 80 then
    raise exception 'a name can be at most 80 characters';
  end if;
  insert into public.scoring_criteria_names (editorial_key, name, updated_at, updated_by)
  values (p_editorial_key, btrim(p_name), now(), (select auth.uid()))
  on conflict (editorial_key) do update
    set name = excluded.name, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
end
$$;
revoke all on function public.set_scoring_criteria_name(text, text) from public, anon;
grant execute on function public.set_scoring_criteria_name(text, text) to authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 4. Settings take effect: rotate, and bring back scores already made
-- -----------------------------------------------------------------------------
create or replace function public.sync_scoring_criteria()
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_snapshot jsonb;
  v_hash text;
  v_key text;
  v_pv text := public.scoring_prompt_version();
  v_model text;
  v_model_snapshot text;
  v_aggregation text;
  v_request_id uuid;
  v_request_hash text;
  v_request_pv text;
  v_request_model text;
  v_rotated boolean := false;
  v_restored integer := 0;
  r record;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;

  -- One sync at a time: two saves racing must not open two requests.
  select c.scoring_model, c.scoring_model_snapshot, c.aggregation_strategy
    into v_model, v_model_snapshot, v_aggregation
    from public.configurations c where c.id = 'default'
    for update;
  if v_model is null then
    raise exception 'configurations row is missing; the pipeline needs one to score';
  end if;

  v_snapshot := public.scoring_config_snapshot();
  v_hash := public.scoring_hash_of_snapshot(v_snapshot);
  v_key := public.scoring_editorial_key(v_snapshot);

  select id, config_hash, prompt_version, model_snapshot
    into v_request_id, v_request_hash, v_request_pv, v_request_model
    from public.scoring_requests
   where status = 'active' and purpose = 'production'
   limit 1
   for update;

  -- A request's definition is immutable (0005), so changed criteria need a new
  -- one. The hash covers themes, domain, pass mark, model alias and prompt
  -- version; the model snapshot is compared too.
  if v_request_id is null
     or v_request_hash is distinct from v_hash
     or v_request_pv is distinct from v_pv
     or v_request_model is distinct from v_model_snapshot then
    if v_request_id is not null then
      perform public.cancel_scoring_request_siblings(v_request_id, gen_random_uuid(), 'request_rotated');
    end if;
    v_request_id := public.create_scoring_request(
      'production', v_pv, '', v_snapshot, v_model, v_model_snapshot, v_aggregation, null);
    perform public.activate_scoring_request(v_request_id);
    v_rotated := true;
  end if;

  -- Same criteria, same score: every post whose current score was made with
  -- other criteria, but that already has one made with these, gets that one
  -- back. Newest first if there are several. No provider call.
  for r in
    select distinct on (sr.raw_post_id) sr.raw_post_id, sr.id
      from public.scoring_results sr
      left join public.analyzed_posts ap on ap.raw_post_id = sr.raw_post_id
      left join public.scoring_results cur on cur.id = ap.current_result_id
     where sr.source = 'openai'
       and sr.editorial_key = v_key
       and sr.prompt_version = v_pv
       and sr.model_snapshot = v_model_snapshot
       and (cur.id is null
            or not (cur.editorial_key is not distinct from v_key
                    and cur.prompt_version is not distinct from v_pv
                    and cur.model_snapshot is not distinct from v_model_snapshot))
     order by sr.raw_post_id, sr.created_at desc
  loop
    perform public.set_current_scoring_result(r.raw_post_id, r.id);
    v_restored := v_restored + 1;
  end loop;

  return jsonb_build_object(
    'request_id', v_request_id,
    'rotated', v_rotated,
    'restored', v_restored,
    'editorial_key', v_key
  );
end
$$;
revoke all on function public.sync_scoring_criteria() from public, anon;
grant execute on function public.sync_scoring_criteria() to authenticated, service_role;

comment on function public.sync_scoring_criteria() is
  'Makes the production scoring request match Settings (rotating it when the criteria changed) '
  'and gives every post its stored score for the current criteria back, if it has one. Called '
  'on Settings save, by queue_scoring and by rescore_scoring_period (0036).';


-- queue_scoring keeps its signature and result; the rotation it did itself is
-- now sync_scoring_criteria's, which also restores scores made with these
-- criteria before queueing anything.
create or replace function public.queue_scoring(p_mode text default 'unscored')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_sync jsonb;
  v_request_id uuid;
  v_count integer;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;

  if p_mode not in ('unscored', 'all') then
    raise exception 'mode must be unscored or all';
  end if;

  v_sync := public.sync_scoring_criteria();
  v_request_id := (v_sync ->> 'request_id')::uuid;

  if p_mode = 'all' then
    v_count := public.enqueue_reevaluation(v_request_id);
  else
    v_count := public.backfill_scoring_for_request(v_request_id);
  end if;

  return jsonb_build_object(
    'request_id', v_request_id,
    'enqueued', v_count,
    'config_rotated', (v_sync ->> 'rotated')::boolean,
    'restored', (v_sync ->> 'restored')::integer,
    'queued_total', (select count(*) from public.scoring_job_state
                      where status in ('pending', 'processing'))
  );
end
$$;


-- -----------------------------------------------------------------------------
-- 5. Re-score one period, and claim jobs by period
-- -----------------------------------------------------------------------------
create or replace function public.rescore_scoring_period(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_sync jsonb;
  v_request_id uuid;
  v_key text;
  v_pv text := public.scoring_prompt_version();
  v_model_snapshot text;
  v_job uuid;
  v_status text;
  v_enqueued integer := 0;
  r record;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;
  if p_from is null or p_to is null or p_from >= p_to then
    raise exception 'a period needs a start before its end';
  end if;

  v_sync := public.sync_scoring_criteria();
  v_request_id := (v_sync ->> 'request_id')::uuid;
  v_key := v_sync ->> 'editorial_key';
  select scoring_model_snapshot into v_model_snapshot from public.configurations where id = 'default';

  for r in
    select rp.id
      from public.raw_posts rp
      join public.analyzed_posts ap on ap.raw_post_id = rp.id
      join public.scoring_results cur on cur.id = ap.current_result_id
     where rp.published_at >= p_from and rp.published_at < p_to
       and not (cur.editorial_key is not distinct from v_key
                and cur.prompt_version is not distinct from v_pv
                and cur.model_snapshot is not distinct from v_model_snapshot)
  loop
    v_job := public.enqueue_scoring_job(r.id, v_request_id);
    if v_job is not null then
      v_enqueued := v_enqueued + 1;
    else
      -- Already has a job under this request: count it if it is still to run,
      -- give it one more try if it failed (as 0032 does for unscored posts).
      select id, status into v_job, v_status from public.scoring_job_state
       where raw_post_id = r.id and scoring_request_id = v_request_id;
      if v_status = 'dead_letter' then
        perform public.revive_scoring_job(v_job);
        v_enqueued := v_enqueued + 1;
      elsif v_status in ('pending', 'processing') then
        v_enqueued := v_enqueued + 1;
      end if;
    end if;
  end loop;

  return jsonb_build_object(
    'request_id', v_request_id,
    'enqueued', v_enqueued,
    'restored', (v_sync ->> 'restored')::integer,
    'config_rotated', (v_sync ->> 'rotated')::boolean
  );
end
$$;
revoke all on function public.rescore_scoring_period(timestamptz, timestamptz) from public, anon;
grant execute on function public.rescore_scoring_period(timestamptz, timestamptz) to authenticated, service_role;

comment on function public.rescore_scoring_period(timestamptz, timestamptz) is
  'Queues for re-scoring the posts published in [p_from, p_to) whose current score was made with '
  'other criteria, after giving back any stored score made with the current ones (0036).';


-- The argument list changes, so the 0031 function is dropped and recreated in
-- the same transaction. Without a window it behaves exactly as 0031, so the
-- deployed worker keeps working between this migration and its own deploy.
drop function public.read_scoring_jobs(integer, integer);

create function public.read_scoring_jobs(
  p_vt integer,
  p_qty integer,
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns table (msg_id bigint, message jsonb, processing_token uuid)
language plpgsql security definer set search_path = '' as $$
declare r record; v_token uuid;
begin
  for r in
    select q.msg_id, q.message
      from pgmq.q_scoring_jobs q
      left join public.raw_posts rp on rp.id = (q.message ->> 'raw_post_id')::uuid
      left join public.analyzed_posts ap on ap.raw_post_id = rp.id
     where q.vt <= clock_timestamp()
       and (p_from is null or rp.published_at >= p_from)
       and (p_to is null or rp.published_at < p_to)
     order by (ap.current_result_id is not null), rp.published_at desc nulls first, q.msg_id
     limit p_qty
       for update of q skip locked
  loop
    update pgmq.q_scoring_jobs m
       set vt = clock_timestamp() + make_interval(secs => p_vt),
           read_ct = m.read_ct + 1
     where m.msg_id = r.msg_id;

    v_token := gen_random_uuid();
    update public.scoring_job_state
       set processing_token = v_token, status = 'processing',
           leased_at = now(), msg_id = r.msg_id, updated_at = now()
     where id = (r.message ->> 'job_id')::uuid
       and status in ('pending', 'processing');
    if found then
      msg_id := r.msg_id; message := r.message; processing_token := v_token;
      return next;
    else
      -- Orphan message (job gone or terminal, e.g. cancelled by a rotation):
      -- archive it rather than re-read it on every drain.
      perform pgmq.archive('scoring_jobs', r.msg_id);
    end if;
  end loop;
end
$$;
revoke all on function public.read_scoring_jobs(integer, integer, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.read_scoring_jobs(integer, integer, timestamptz, timestamptz) to service_role;

comment on function public.read_scoring_jobs(integer, integer, timestamptz, timestamptz) is
  'Claims a batch of scoring jobs: never-scored posts before re-scores, newest first within each. '
  'With p_from/p_to, only posts published in [p_from, p_to) are claimed; the rest stay queued (0036).';


-- -----------------------------------------------------------------------------
-- 6. What the screens read
-- -----------------------------------------------------------------------------

-- The criteria in force, and since when they have been used for scoring.
create or replace function public.current_scoring_criteria()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_snapshot jsonb := public.scoring_config_snapshot();
  v_key text := public.scoring_editorial_key(v_snapshot);
  v_pv text := public.scoring_prompt_version();
  v_model_snapshot text;
  v_since timestamptz;
  v_applied boolean := false;
  r record;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;

  select scoring_model_snapshot into v_model_snapshot from public.configurations where id = 'default';

  -- Walk back over the production requests while they carry these criteria;
  -- a pass-mark change rotates the request but does not change the criteria.
  for r in
    select created_at, config_snapshot, prompt_version, model_snapshot, status
      from public.scoring_requests
     where purpose = 'production'
     order by created_at desc
  loop
    exit when public.scoring_editorial_key(r.config_snapshot) <> v_key
           or r.prompt_version is distinct from v_pv
           or r.model_snapshot is distinct from v_model_snapshot;
    v_since := r.created_at;
    if r.status = 'active' then v_applied := true; end if;
  end loop;

  return jsonb_build_object(
    'editorial_key', v_key,
    'themes', public.scoring_snapshot_themes(v_snapshot),
    'domain', v_snapshot ->> 'editorial_domain',
    'threshold', (v_snapshot ->> 'min_relevance_score')::numeric,
    'prompt_version', v_pv,
    'model', v_model_snapshot,
    'name', (select name from public.scoring_criteria_names where editorial_key = v_key),
    'since', v_since,
    'applied', v_applied
  );
end
$$;
revoke all on function public.current_scoring_criteria() from public, anon;
grant execute on function public.current_scoring_criteria() to authenticated, service_role;


-- Per post of a period: scored with the current criteria, with earlier ones (and
-- what differs), or not yet; plus the counts the Rating screen shows.
create or replace function public.scoring_status_for_period(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_snapshot jsonb := public.scoring_config_snapshot();
  v_key text := public.scoring_editorial_key(v_snapshot);
  v_pv text := public.scoring_prompt_version();
  v_model_snapshot text;
  v_request_id uuid;
  v_posts jsonb;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;
  if p_from is null or p_to is null or p_from >= p_to then
    raise exception 'a period needs a start before its end';
  end if;

  select scoring_model_snapshot into v_model_snapshot from public.configurations where id = 'default';
  select id into v_request_id from public.scoring_requests
   where status = 'active' and purpose = 'production' limit 1;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', x.id,
           'state', case when x.result_id is null then 'unscored'
                         when cardinality(x.differs) = 0 then 'current'
                         else 'earlier' end,
           'differs', to_jsonb(x.differs),
           'scored_at', x.scored_at,
           'queued', x.queued
         )), '[]'::jsonb)
    into v_posts
    from (
      select rp.id,
             cur.id as result_id,
             cur.created_at as scored_at,
             case when cur.id is null then array[]::text[]
                  -- Fast path: same criteria, nothing to explain.
                  when cur.editorial_key = v_key
                       and cur.prompt_version is not distinct from v_pv
                       and cur.model_snapshot is not distinct from v_model_snapshot then array[]::text[]
                  else public.scoring_criteria_differs(
                         cur.config_snapshot, cur.prompt_version, cur.model_snapshot,
                         v_snapshot, v_pv, v_model_snapshot) end as differs,
             exists (select 1 from public.scoring_job_state js
                      where js.raw_post_id = rp.id
                        and js.scoring_request_id = v_request_id
                        and js.status in ('pending', 'processing')) as queued
        from public.raw_posts rp
        left join public.analyzed_posts ap on ap.raw_post_id = rp.id
        left join public.scoring_results cur on cur.id = ap.current_result_id
       where rp.published_at >= p_from and rp.published_at < p_to
    ) x;

  return jsonb_build_object(
    'criteria', public.current_scoring_criteria(),
    'posts', v_posts,
    'counts', jsonb_build_object(
      'total',    jsonb_array_length(v_posts),
      'current',  (select count(*) from jsonb_array_elements(v_posts) e where e ->> 'state' = 'current'),
      'earlier',  (select count(*) from jsonb_array_elements(v_posts) e where e ->> 'state' = 'earlier'),
      'unscored', (select count(*) from jsonb_array_elements(v_posts) e where e ->> 'state' = 'unscored'),
      'queued',   (select count(*) from jsonb_array_elements(v_posts) e where (e ->> 'queued')::boolean)
    )
  );
end
$$;
revoke all on function public.scoring_status_for_period(timestamptz, timestamptz) from public, anon;
grant execute on function public.scoring_status_for_period(timestamptz, timestamptz) to authenticated, service_role;


-- Every score one post ever got, newest first, each with its criteria and
-- whether it can be compared with the current ones.
create or replace function public.post_scoring_history(p_raw_post_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_snapshot jsonb := public.scoring_config_snapshot();
  v_pv text := public.scoring_prompt_version();
  v_model_snapshot text;
  v_current uuid;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;

  select scoring_model_snapshot into v_model_snapshot from public.configurations where id = 'default';
  select current_result_id into v_current from public.analyzed_posts where raw_post_id = p_raw_post_id;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', sr.id,
             'scored_at', sr.created_at,
             'overall', sr.overall_relevance,
             'reason', sr.reason,
             'scores', (
               select coalesce(jsonb_agg(jsonb_build_object(
                        'label', t ->> 'label',
                        'score', (sr.theme_scores ->> (t ->> 'theme_id'))::numeric
                      ) order by (t ->> 'position')::integer nulls last), '[]'::jsonb)
                 from jsonb_array_elements(sr.config_snapshot -> 'themes') t
                where sr.theme_scores ? (t ->> 'theme_id')
             ),
             'themes', public.scoring_snapshot_themes(sr.config_snapshot),
             'domain', sr.config_snapshot ->> 'editorial_domain',
             'model', sr.model_snapshot,
             'prompt_version', sr.prompt_version,
             'editorial_key', sr.editorial_key,
             'name', n.name,
             'is_current', sr.id = v_current,
             'differs', to_jsonb(public.scoring_criteria_differs(
                          sr.config_snapshot, sr.prompt_version, sr.model_snapshot,
                          v_snapshot, v_pv, v_model_snapshot))
           ) order by sr.created_at desc)
      from public.scoring_results sr
      left join public.scoring_criteria_names n on n.editorial_key = sr.editorial_key
     where sr.raw_post_id = p_raw_post_id
       and sr.source = 'openai'
  ), '[]'::jsonb);
end
$$;
revoke all on function public.post_scoring_history(uuid) from public, anon;
grant execute on function public.post_scoring_history(uuid) to authenticated, service_role;


-- Every set of criteria production scoring has used, with when and how many
-- posts carry a score made with it now. The current criteria come first, even
-- before anything has been scored with them.
create or replace function public.scoring_criteria_history()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_snapshot jsonb := public.scoring_config_snapshot();
  v_key text := public.scoring_editorial_key(v_snapshot);
  v_rows jsonb;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;

  with res as (
    select sr.raw_post_id, sr.created_at, sr.config_snapshot, sr.editorial_key as k
      from public.scoring_results sr
      join public.scoring_requests q on q.id = sr.scoring_request_id and q.purpose = 'production'
     where sr.source = 'openai'
  ),
  grouped as (
    select k, min(created_at) as first_scored, max(created_at) as last_scored,
           count(*) as scores, count(distinct raw_post_id) as posts_scored
      from res group by k
  ),
  latest as (
    select distinct on (k) k, config_snapshot from res order by k, created_at desc
  ),
  on_current as (
    select sr.editorial_key as k, count(*) as n
      from public.analyzed_posts ap
      join public.scoring_results sr on sr.id = ap.current_result_id
     group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'editorial_key', g.k,
           'themes', public.scoring_snapshot_themes(l.config_snapshot),
           'domain', l.config_snapshot ->> 'editorial_domain',
           'name', n.name,
           'first_scored', g.first_scored,
           'last_scored', g.last_scored,
           'scores', g.scores,
           'posts_scored', g.posts_scored,
           'posts_current', coalesce(c.n, 0),
           'is_current', g.k = v_key,
           'can_restore', g.k <> v_key and (l.config_snapshot ->> 'editorial_domain') is not null
         ) order by (g.k = v_key) desc, g.last_scored desc), '[]'::jsonb)
    into v_rows
    from grouped g
    join latest l on l.k = g.k
    left join on_current c on c.k = g.k
    left join public.scoring_criteria_names n on n.editorial_key = g.k;

  if not exists (select 1 from jsonb_array_elements(v_rows) e where (e ->> 'is_current')::boolean) then
    v_rows := jsonb_build_array(jsonb_build_object(
      'editorial_key', v_key,
      'themes', public.scoring_snapshot_themes(v_snapshot),
      'domain', v_snapshot ->> 'editorial_domain',
      'name', (select name from public.scoring_criteria_names where editorial_key = v_key),
      'first_scored', null, 'last_scored', null,
      'scores', 0, 'posts_scored', 0, 'posts_current', 0,
      'is_current', true, 'can_restore', false
    )) || v_rows;
  end if;

  return v_rows;
end
$$;
revoke all on function public.scoring_criteria_history() from public, anon;
grant execute on function public.scoring_criteria_history() to authenticated, service_role;


-- Before Settings saves: would these themes and domain change the criteria, how
-- many posts would then carry a score from earlier criteria, and how many would
-- get back a score already made with the new ones.
create or replace function public.preview_scoring_criteria(p_themes jsonb, p_domain text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_snapshot jsonb := public.scoring_config_snapshot();
  v_key text := public.scoring_editorial_key(v_snapshot);
  v_draft jsonb := jsonb_build_object('themes', coalesce(p_themes, '[]'::jsonb), 'editorial_domain', p_domain);
  v_draft_key text := public.scoring_editorial_key(v_draft);
  v_pv text := public.scoring_prompt_version();
  v_model_snapshot text;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;
  select scoring_model_snapshot into v_model_snapshot from public.configurations where id = 'default';

  if v_draft_key = v_key then
    return jsonb_build_object('changes', false, 'editorial_key', v_key);
  end if;

  return jsonb_build_object(
    'changes', true,
    'editorial_key', v_draft_key,
    'name', (select name from public.scoring_criteria_names where editorial_key = v_draft_key),
    -- Scored with today's criteria: these become "earlier criteria".
    'posts_current', (
      select count(*) from public.analyzed_posts ap
        join public.scoring_results sr on sr.id = ap.current_result_id
       where sr.editorial_key = v_key
         and sr.prompt_version is not distinct from v_pv
         and sr.model_snapshot is not distinct from v_model_snapshot),
    'posts_current_last_30_days', (
      select count(*) from public.analyzed_posts ap
        join public.scoring_results sr on sr.id = ap.current_result_id
        join public.raw_posts rp on rp.id = ap.raw_post_id
       where rp.published_at >= now() - interval '30 days'
         and sr.editorial_key = v_key
         and sr.prompt_version is not distinct from v_pv
         and sr.model_snapshot is not distinct from v_model_snapshot),
    -- Already scored once with the new criteria: they get that score back.
    'posts_restorable', (
      select count(distinct sr.raw_post_id) from public.scoring_results sr
       where sr.source = 'openai'
         and sr.editorial_key = v_draft_key
         and sr.prompt_version = v_pv
         and sr.model_snapshot = v_model_snapshot)
  );
end
$$;
revoke all on function public.preview_scoring_criteria(jsonb, text) from public, anon;
grant execute on function public.preview_scoring_criteria(jsonb, text) to authenticated, service_role;


-- "Use these again": put an earlier set of criteria back into Settings and give
-- every post its stored score for them.
create or replace function public.restore_scoring_criteria(p_editorial_key text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_snapshot jsonb;
  v_themes jsonb;
begin
  if coalesce((select auth.role()), '') <> 'service_role'
     and not (select public.is_editor()) then
    raise exception 'not authorised';
  end if;

  select sr.config_snapshot into v_snapshot
    from public.scoring_results sr
    join public.scoring_requests q on q.id = sr.scoring_request_id and q.purpose = 'production'
   where sr.source = 'openai'
     and sr.editorial_key = p_editorial_key
   order by sr.created_at desc
   limit 1;
  if v_snapshot is null then
    raise exception 'no scores were ever made with these criteria';
  end if;
  if (v_snapshot ->> 'editorial_domain') is null then
    raise exception 'these criteria are older than the editorial domain setting and cannot be restored';
  end if;

  -- Positions renumbered 1..n in the snapshot's own order.
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'theme_id', e.t ->> 'theme_id',
           'label', e.t ->> 'label',
           'description', e.t ->> 'description',
           'active', true,
           'position', e.n
         )) order by e.n)
    into v_themes
    from (
      select a.t, row_number() over (order by (a.t ->> 'position')::integer nulls last, a.ord) as n
        from jsonb_array_elements(v_snapshot -> 'themes') with ordinality as a(t, ord)
    ) e;

  perform public.set_scoring_themes(v_themes);
  update public.configurations
     set editorial_domain = v_snapshot ->> 'editorial_domain', updated_at = now()
   where id = 'default';

  return public.sync_scoring_criteria();
end
$$;
revoke all on function public.restore_scoring_criteria(text) from public, anon;
grant execute on function public.restore_scoring_criteria(text) to authenticated, service_role;

comment on function public.restore_scoring_criteria(text) is
  'Puts the themes (with descriptions) and editorial domain of an earlier set of criteria back '
  'into Settings, then syncs: posts with a stored score for them get it back, no new call (0036).';
