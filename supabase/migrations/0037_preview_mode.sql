-- =============================================================================
-- 0037_preview_mode.sql — new work is shown to one account before everyone
-- =============================================================================
--
-- Asked for by the operator on 2026-12-17: changes go to the live site hidden,
-- visible only to him, each framed in its own colour with its date and an
-- explanation on hover; once he approves, they are released to everyone.
-- Without a second database or site: the same project, the same data.
--
-- editors.preview is that switch, per account. It only decides what the
-- browser SHOWS (frontend/src/lib/preview.tsx and lib/changes.ts); it grants no
-- access, since the database never asks it. What a previewer does through the
-- new screens is real: same tables, same data, as the operator accepted
-- ("it's fine if I can change the database; I do these things anyway").
--
-- No policy lets an editor change it: editors has a SELECT policy only (0002),
-- so the flag is set by an admin in SQL, e.g.
--   update public.editors set preview = true where email = '<operator>';
-- =============================================================================

alter table public.editors
  add column preview boolean not null default false;

comment on column public.editors.preview is
  'Shows this account changes that are not released to everyone yet, framed and explained '
  '(lib/changes.ts). Display only; grants nothing. Set by an admin in SQL (0037).';
