-- =============================================================================
-- 0038 — Only posts scored with the current criteria go on (asked 2026-12-21)
--
-- The operator's question after step 1 (0036): if someone changes the themes,
-- re-scores some posts and then makes a carousel, can posts scored with
-- different criteria end up mixed? They could, in two ways:
--
--   1. Topics (the `cluster` function) took every anonymised post of the
--      period whose anonymized_posts_current.overall_relevance passed the
--      threshold. That number is a COPY made when the post was anonymised
--      (0014 complete_anonymize_job); set_current_scoring_result (0005) never
--      updates it. A post anonymised at 93 under the September themes and
--      re-scored to 20 under new ones still went into Topics at 93.
--   2. Nothing outside Rating knew about criteria at all, so a period with
--      posts scored under different themes was grouped as one.
--
-- The rule from here on, for callers that ask for it (the new screens, in
-- preview until the operator releases step 1): a post goes on to anonymising,
-- grouping and the carousel only when its CURRENT score was made with the
-- CURRENT criteria (same themes and domain, prompt version and model — the
-- same "comparable" as scoring_status_for_period in 0036), and that score
-- passes the threshold. Callers that do not ask get exactly the old behaviour.
--
--   scoring_current_fingerprint()        the criteria a score must match
--   clustering_runs.scoring_criteria     which criteria a grouping was made with
--   record_clustering_run_criteria(run)  sets it from the run's input posts
--   topic_eligible_posts(from, to)       Topics' input under the rule above
--   read_anonymize_jobs(…, p_current_criteria)  claims only such posts
--
-- Nothing here re-scores, re-anonymises or regroups anything. The only data
-- written is the new column, back-filled for existing groupings.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. What a score must match to be current
-- -----------------------------------------------------------------------------
create or replace function public.scoring_current_fingerprint()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'editorial_key', public.scoring_editorial_key(public.scoring_config_snapshot()),
    'prompt_version', public.scoring_prompt_version(),
    'model_snapshot', (select scoring_model_snapshot from public.configurations where id = 'default')
  )
$$;
revoke all on function public.scoring_current_fingerprint() from public, anon;
grant execute on function public.scoring_current_fingerprint() to authenticated, service_role;
comment on function public.scoring_current_fingerprint() is
  'The criteria a score must have been made with to count as current: editorial key (themes, '
  'descriptions, domain), prompt version and model snapshot. Same test as scoring_status_for_period (0036).';


-- -----------------------------------------------------------------------------
-- 2. Which criteria a grouping was made with
-- -----------------------------------------------------------------------------
alter table public.clustering_runs add column scoring_criteria jsonb;

comment on column public.clustering_runs.scoring_criteria is
  'The scoring criteria every input post of this grouping was scored with, as '
  'scoring_current_fingerprint() writes them; null when they were mixed or unknown. '
  'The new Topics screen offers a carousel only from a grouping whose criteria are '
  'the current ones (0038).';

-- Existing groupings: the score each input post had when the grouping ran
-- (its newest production result created before the run). A grouping gets
-- criteria only if every input post has such a score and they all agree.
with run_size as (
  select clustering_run_id, count(*) as n
    from public.clustering_run_posts
   group by 1
),
per_post as (
  select distinct on (crp.clustering_run_id, crp.raw_post_id)
         crp.clustering_run_id, sr.editorial_key, sr.prompt_version, sr.model_snapshot
    from public.clustering_run_posts crp
    join public.clustering_runs cr on cr.id = crp.clustering_run_id
    join public.scoring_results sr on sr.raw_post_id = crp.raw_post_id and sr.created_at <= cr.created_at
    join public.scoring_requests q on q.id = sr.scoring_request_id and q.purpose = 'production'
   order by crp.clustering_run_id, crp.raw_post_id, sr.created_at desc
),
uniform as (
  select p.clustering_run_id,
         min(p.editorial_key) as editorial_key,
         min(p.prompt_version) as prompt_version,
         min(p.model_snapshot) as model_snapshot
    from per_post p
    join run_size s on s.clustering_run_id = p.clustering_run_id
   group by p.clustering_run_id, s.n
  having count(*) = s.n
     and count(distinct concat_ws('|', coalesce(p.editorial_key, ''), coalesce(p.prompt_version, ''),
                                  coalesce(p.model_snapshot, ''))) = 1
     and bool_and(p.editorial_key is not null)
)
update public.clustering_runs cr
   set scoring_criteria = jsonb_build_object(
         'editorial_key', u.editorial_key,
         'prompt_version', u.prompt_version,
         'model_snapshot', u.model_snapshot)
  from uniform u
 where u.clustering_run_id = cr.id;


-- For a new grouping: the criteria of its input posts' scores in use now.
-- Called by `cluster` right after the input is recorded, on every path.
create or replace function public.record_clustering_run_criteria(p_run_id uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
  v_criteria jsonb;
begin
  select count(*) into v_n from public.clustering_run_posts where clustering_run_id = p_run_id;
  if v_n = 0 then return null; end if;

  select case
           when count(*) = v_n
            and count(distinct concat_ws('|', coalesce(sr.editorial_key, ''), coalesce(sr.prompt_version, ''),
                                         coalesce(sr.model_snapshot, ''))) = 1
            and bool_and(sr.editorial_key is not null)
           then jsonb_build_object(
                  'editorial_key', min(sr.editorial_key),
                  'prompt_version', min(sr.prompt_version),
                  'model_snapshot', min(sr.model_snapshot))
         end
    into v_criteria
    from public.clustering_run_posts crp
    join public.analyzed_posts ap on ap.raw_post_id = crp.raw_post_id
    join public.scoring_results sr on sr.id = ap.current_result_id
   where crp.clustering_run_id = p_run_id;

  update public.clustering_runs set scoring_criteria = v_criteria where id = p_run_id;
  return v_criteria;
end
$$;
revoke all on function public.record_clustering_run_criteria(uuid) from public, anon, authenticated;
grant execute on function public.record_clustering_run_criteria(uuid) to service_role;
comment on function public.record_clustering_run_criteria(uuid) is
  'Sets clustering_runs.scoring_criteria from the scores its input posts use now: the common '
  'criteria, or null when they differ. Called by the cluster function (0038).';


-- -----------------------------------------------------------------------------
-- 3. Topics' input under the rule
-- -----------------------------------------------------------------------------
-- Same window convention as the cluster function's own query: published_at
-- within [p_from, p_to], both ends included. Ordered by raw_post_id, which the
-- grouping relies on for determinism (cluster/data.ts).
create or replace function public.topic_eligible_posts(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_fp jsonb := public.scoring_current_fingerprint();
  v_min numeric := (select min_relevance_score from public.configurations where id = 'default');
  v_posts jsonb;
  v_earlier int;
begin
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'a period needs a start no later than its end';
  end if;

  with base as (
    select apc.raw_post_id, apc.current_result_id as anonymize_result_id, apc.anonymized_text,
           ap.overall_relevance,
           (sr.editorial_key = v_fp ->> 'editorial_key'
             and sr.prompt_version is not distinct from v_fp ->> 'prompt_version'
             and sr.model_snapshot is not distinct from v_fp ->> 'model_snapshot') as is_current
      from public.anonymized_posts_current apc
      join public.raw_posts rp on rp.id = apc.raw_post_id
      join public.analyzed_posts ap on ap.raw_post_id = apc.raw_post_id
      join public.scoring_results sr on sr.id = ap.current_result_id
     where apc.current_result_id is not null
       and rp.published_at >= p_from and rp.published_at <= p_to
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'raw_post_id', b.raw_post_id,
           'anonymize_result_id', b.anonymize_result_id,
           'anonymized_text', b.anonymized_text,
           'overall_relevance', b.overall_relevance
         ) order by b.raw_post_id) filter (where b.is_current and b.overall_relevance >= v_min), '[]'::jsonb),
         count(*) filter (where not b.is_current)
    into v_posts, v_earlier
    from base b;

  return jsonb_build_object('posts', v_posts, 'left_out_earlier', v_earlier, 'criteria', v_fp);
end
$$;
revoke all on function public.topic_eligible_posts(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.topic_eligible_posts(timestamptz, timestamptz) to service_role;
comment on function public.topic_eligible_posts(timestamptz, timestamptz) is
  'Anonymised posts of [p_from, p_to] whose score in use was made with the current criteria and '
  'passes the threshold, with that score (not the copy taken at anonymisation); plus how many '
  'anonymised posts of the period were left out for carrying earlier criteria (0038).';


-- -----------------------------------------------------------------------------
-- 4. Anonymise only such posts, when asked
-- -----------------------------------------------------------------------------
-- 0035's body, plus p_current_criteria. Enqueueing stays as it was
-- (backfill_anonymize_jobs enqueues every eligible post); only the claim
-- skips posts whose score is from earlier criteria or no longer passes the
-- threshold. They stay queued, untouched, for when they are re-scored.
drop function public.read_anonymize_jobs(integer, integer, timestamptz, timestamptz);

create function public.read_anonymize_jobs(
  p_vt integer,
  p_qty integer,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_current_criteria boolean default false
)
returns table (msg_id bigint, message jsonb, processing_token uuid)
language plpgsql security definer set search_path = '' as $$
declare
  r record; v_token uuid;
  v_fp jsonb := case when p_current_criteria then public.scoring_current_fingerprint() end;
  v_min numeric := (select min_relevance_score from public.configurations where id = 'default');
begin
  for r in
    -- raw_posts is a left join so an orphan message, whose post is gone, still
    -- surfaces (nulls first) and reaches the archive branch below.
    select q.msg_id, q.message
      from pgmq.q_anonymize_jobs q
      left join public.raw_posts rp on rp.id = (q.message ->> 'raw_post_id')::uuid
      left join public.anonymized_posts_current apc on apc.raw_post_id = rp.id
     where q.vt <= clock_timestamp()
       and (p_from is null or rp.published_at >= p_from)
       and (p_to is null or rp.published_at < p_to)
       and (not p_current_criteria
            or rp.id is null
            or exists (
                 select 1
                   from public.analyzed_posts ap
                   join public.scoring_results sr on sr.id = ap.current_result_id
                  where ap.raw_post_id = rp.id
                    and ap.overall_relevance >= v_min
                    and sr.editorial_key = v_fp ->> 'editorial_key'
                    and sr.prompt_version is not distinct from v_fp ->> 'prompt_version'
                    and sr.model_snapshot is not distinct from v_fp ->> 'model_snapshot'))
     order by (apc.raw_post_id is not null), rp.published_at desc nulls first, q.msg_id
     limit p_qty
       for update of q skip locked
  loop
    update pgmq.q_anonymize_jobs m
       set vt = clock_timestamp() + make_interval(secs => p_vt),
           read_ct = m.read_ct + 1
     where m.msg_id = r.msg_id;

    v_token := gen_random_uuid();
    update public.anonymize_job_state
       set processing_token = v_token, status = 'processing',
           leased_at = now(), msg_id = r.msg_id, updated_at = now()
     where id = (r.message ->> 'job_id')::uuid
       and status in ('pending', 'processing');
    if found then
      msg_id := r.msg_id; message := r.message; processing_token := v_token;
      return next;
    else
      -- Orphan message: job row gone or already terminal. Archive so it's not
      -- re-read forever.
      perform pgmq.archive('anonymize_jobs', r.msg_id);
    end if;
  end loop;
end
$$;
revoke all on function public.read_anonymize_jobs(integer, integer, timestamptz, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.read_anonymize_jobs(integer, integer, timestamptz, timestamptz, boolean) to service_role;

comment on function public.read_anonymize_jobs(integer, integer, timestamptz, timestamptz, boolean) is
  'Claims a batch of anonymise jobs: never-anonymised posts before re-anonymisations, newest first within each. '
  'With p_from/p_to, only posts published in [p_from, p_to) are claimed; the rest stay queued (0035). '
  'With p_current_criteria, only posts whose score in use was made with the current criteria and passes '
  'the threshold; the rest stay queued (0038).';
