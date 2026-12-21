# CUES-TCA — consolidated requirements, plan and handoff

**Audience:** the developer with Git access who will continue the work.
**Purpose:** everything needed to carry on without reading any chat history.
**Written:** 2026-09-15. Language: English, to match the rest of `docs/`.

This file is the authoritative task list. `docs/SESSION_HANDOFF.md` remains the
narrative record of how the system got here and why particular decisions were
made; read it when a task below points at it. `docs/user-guide-corrections.md`
is where drift between the product and the Word user guide is recorded.

---

## 0. Read this before you change anything

### 0.1 Where the code is

| | |
| --- | --- |
| Branch | `phase6-frontend-binding` — **all current work is here, not on `main`** |
| Last commit deployed | see `git log origin/phase6-frontend-binding` — last code change 2026-11-19 (`a885eb6`), §9.7 |
| Supabase project | `bxaovkzemfyxrxbcqask` (`cues-tca`, eu-west-1) |
| Production frontend | cues-tca.netlify.app, deployed from `phase6-frontend-binding` by Netlify on push. New "journey" layout since 2026-11-17 (§9.6), call follow-ups and Legacy hidden since 2026-11-19 (§9.7); bundle `index-D4OLJDd3.js` |
| Migrations | applied through **`0034`**, over the Management API, not `db push` — see §9.4–§9.7 |
| Edge Functions | `ingest` v10, `score-worker` v12, `anonymize-worker` v13, `cluster` v7, `generate` **v9** (`generate_v6` / `publication_v4`), `discover-brands` v7, `slide-images` v3 |

`origin/phase6-frontend-binding` was fetched on 2026-09-15 and carried **no
commits beyond `6ad6ef1`**. Netlify was serving the bundle built from it.

**Update, same day:** Track A's naming/UI work (§7 A3–A8) was implemented on
`frontend-design-system` — not `phase6-frontend-binding` — as commit `cc3dab0`.
That branch already contains everything through `162f80f`
(this file's own commit) merged in. `cc3dab0` is **committed but not pushed**
and **not yet merged into `phase6-frontend-binding`**. See
`docs/NEXT_SESSION_HANDOFF.md` for the current pointer.

**Update 2026-11-19:** the two paragraphs above and `docs/NEXT_SESSION_HANDOFF.md` are
September history. The current state and the open items are in **§9.8**; start there, then
§9.7 and §9.6.

### 0.2 Reconciliation check — do this first

Χάρης has stated he has begun implementing changes that have not all been
reported here. Nothing in this document should be treated as untouched ground
until that is checked. **Before starting any task below:**

1. `git fetch --all` and compare against `6ad6ef1`. Look on every branch, not
   only `phase6-frontend-binding`, and ask Χάρης about uncommitted local work.
2. Compare the deployed bundle hash on cues-tca.netlify.app with a local
   `npm run build`. If they differ, someone deployed something this document
   does not know about.
3. For every task marked **TO CONFIRM**, resolve it with Χάρης before writing
   code. Those are the places where duplicate or conflicting work is likely.
4. Re-read §5 (verification) before declaring anything finished.

**Before anything else, read §9** — it records what the live system showed on
2026-10-15, including the trial usage, the absence of tenancy separation, and
two access changes that affect how you deploy.

### 0.3 What the status words mean

Three different things, deliberately kept apart:

- **Implemented** — the code exists on the branch.
- **Verified** — exercised against the running application, not only compiled.
  Where this is claimed, the evidence is named.
- **In the tester's build** — present in the bundle currently served by
  cues-tca.netlify.app, which is what TechnoAlimenti will open.

A task is only `DONE` when all three are true and its completion criteria are met.

### 0.4 Scope

In scope: making the existing CUES-TCA simple and legible for an ordinary user,
from sources and settings through to post/carousel, human editing and approval,
and export.

Out of scope for this round: CO₂ calculation and any other tool; automatic
publishing to LinkedIn or any platform (never requested); a billing dashboard or
payment system (see ACC-04 for what was actually asked).

---

## 1. Direction

Theocharis Moisis (TechnoAlimenti) reviewed the product as an ordinary user.
The direction agreed from that review:

> Make the existing CUES-TCA simple and understandable for a plain user, with a
> clear path from sources and settings to post/carousel, human editing and
> approval, and export. Whatever offers concrete value must be clearly visible.
> Whatever has no clear use should be re-examined and simplified or removed.
> Deferred capabilities stay deferred until testers ask for them.

Two consequences worth stating, because they decide arguments later:

- **The tool produces posts *and* carousels.** Do not mechanically rename
  "publication" to "carousel" — see NAM-04.
- **The tool produces and exports content. It does not publish it.**

---

## 2. Consolidated requirements

IDs are stable. Use them in commits, branches and questions. Nothing is renumbered.

Each task states: required behaviour · status and evidence · dependencies ·
who is responsible · completion criteria.

### 2.1 Naming and terminology

#### NAM-01 — `Objective` becomes `Settings`
- **Required:** the tab and every in-app reference to it read "Settings".
- **Status:** **VERIFIED in the running app, 2026-09-15.** `Layout.tsx` nav
  label, the screen's own `<h1>`, the save toast, and every `reaches` badge
  that named "Objective" now say "Settings" (`cc3dab0`). Route `/objective`
  was deliberately left as-is, per this task's own scope note.
  `grep -rn "Objective" frontend/src` now returns only the route path,
  the component name `Objective()`, and code comments — no user-visible string.
  Exercised against a fresh local Supabase stack (`supabase db reset`, all 28
  migrations) + `npm run dev`, signed in as a throwaway `editor`-role account:
  nav shows "Settings", the Settings `<h1>` reads "Settings", zero console
  errors. Screenshot evidence in session scratchpad. **Not yet on
  cues-tca.netlify.app** — deploy is still A12.
- **Evidence:** explicit agreement with Theocharis.
- **Dependencies:** none. Blocks DOC-01.
- **Responsible:** developer.
- **Done when:** nav shows "Settings"; no visible string in the app calls that
  screen "Objective"; `grep -rn "Objective" frontend/src` returns only route
  paths and file names. *(Grep condition met; verified-in-app is now done. Only
  in-tester's-build remains — see A12/A13.)*

#### NAM-02 — `Posts` becomes `Rating`
- **Required:** the tab reads "Rating".
- **Status:** **VERIFIED in the running app, 2026-09-15.** `Layout.tsx` nav
  label, `Posts.tsx`'s own `<h1>`, and the `reaches`/`STAGE_TONES` references
  on Settings now say "Rating" (`cc3dab0`). Confirmed same session as NAM-01:
  nav and screen `<h1>` both read "Rating", not deployed yet.
- **Evidence:** explicit agreement with Theocharis. **This supersedes an earlier
  recommendation in this project to keep "Posts"** on the grounds that the name
  was incomplete rather than wrong. The explicit agreement wins.
- **Dependencies:** none. Blocks DOC-01.
- **Responsible:** developer.
- **Done when:** as NAM-01, for "Posts".

#### NAM-03 — the product title/description says what it makes
- **Required:** the title or description makes clear the tool produces **posts
  and carousels**.
- **Status:** **VERIFIED in the running app, 2026-09-15.** The header now
  carries a one-line description under "Editorial Cloud": "LinkedIn posts and
  carousels, ready for review" (`Layout.tsx`, `cc3dab0`). No new product name
  was invented, per the constraint below. Visible on every screen in the
  running app (it's in the shared header), not deployed yet.
- **Open:** **no final new product name has been agreed.** Do not invent one.
- **Dependencies:** none.
- **Responsible:** developer for the description; Χάρης + Theocharis for any
  name change.
- **Done when:** a user landing on the app can tell from the header or a one-line
  description that it produces LinkedIn posts and carousels.

#### NAM-04 — remove vague "publication" / «έκδοση» *(create-carousel button text: NOT reachable this session — see A11 note below)*
- **Required:** where the interface or guide says "publication" ambiguously, say
  **post** or **carousel** according to what is actually meant at that point.
  Specifically requested: the creation step must read **"Create the carousel"**,
  not "Create the publication".
- **Constraint, stated explicitly:** do **not** replace every occurrence of
  "publication" with "carousel" — the tool also produces posts, and some places
  legitimately mean the whole output of a period.
- **Status:** **IMPLEMENTED for the interface, not yet verified, deployed, or
  applied to the guide.** All the occurrences named below were fixed in
  `cc3dab0`, plus several found by a follow-up review pass (fixed in a second
  commit same session): the Topics screen's create button now reads exactly
  "Create the carousel"; its box heading reads "Create a post and carousel";
  `PublicationPanel.tsx`'s heading is now "Your carousel", its text-editing
  section is "Post text", and "Untitled publication" is "Untitled carousel";
  toast copy in Clusters.tsx ("The post and carousel failed to generate.",
  "Drafted — approve it in Review.") and the "Draft ready" label no longer say
  "publication". Left alone, deliberately: the `kind: 'publication'` /
  `'(per_cluster,publication)'` strings are backend API contract values, not
  user-visible text, and several code comments — matching the "not every
  occurrence" constraint above.
- **Evidence:** explicit request.
- **Dependencies:** NAM-05, NAM-06 — decide names once, then apply.
- **Responsible:** developer, after the naming decisions.
- **Done when:** every user-visible "publication" either says post/carousel
  correctly or is deliberately kept and justified in a code comment; the create
  button reads "Create the carousel"; UI and guide agree. *(UI side done; the
  guide has not been touched — DOC-01/DOC-04 still pending.)*

#### NAM-05 — what the `Clusters` tab should be called
- **Required:** a decision. The current name is internal jargon.
- **Status:** **DECIDED, IMPLEMENTED and VERIFIED in the running app,
  2026-09-15.** Χάρης confirmed `Topics` (2026-09-15). Applied to the nav
  label, the screen's own `<h1>` (was "Anonymised & Clusters"), every
  `reaches`/`STAGE_TONES` reference on Settings, and the cross-links from
  Generate.tsx and Review.tsx that used to say "the Clusters view" (`cc3dab0`
  + follow-up commit). Confirmed live: nav label "Topics", screen `<h1>`
  "Topics" (route stays `/clusters`, as designed), Review's empty-state text
  correctly says "run a generation from the Topics view". Not deployed yet.
- **Conflict to resolve:** an earlier proposal in this project was
  `Clusters → Publication`. **NAM-04 supersedes it** — "publication" is exactly
  the vague word being removed. A new name is required.
- **Design proposal (not agreed):** ~~`Topics`~~ — **agreed, see Status above.**
  It names what the grouping produces, avoids the word "publication", and does
  **not** collide with `Themes`, which is already taken by the six scoring
  themes on the Settings screen. That collision is real and is the source of
  Theocharis's question "what is the relationship between themes and
  clusters?" — do not make it worse by calling this screen "Themes".
- **Responsible:** Χάρης decides.
- **Done when:** a name is chosen and applied with NAM-04.

#### NAM-06 — labels for the review-and-download step
- **Required:** the user must easily understand where they *see* and where they
  *download* the result.
- **Status:** **DECIDED and APPLIED, 2026-09-15.** Χάρης picked **Option B**
  (`Review & Approve` / `Your carousel, ready to download`). Cherry-picked
  from `nam06-option-b-review-approve` (`008653b`) onto
  `phase6-frontend-binding` as `b05e9fc`. `npm run build` verified clean
  after applying. Not yet pushed/deployed — see "Done when" below for what's
  left. The underlying interface work is done — see CAR-01.
- **Note:** "Review and Download" and "Carousel Download" were given as
  **examples, not final labels.**
- **Live strings today** (verified in `frontend/src/`, commit `9a2f7c8`):
  the nav tab reads **`Review`** (`frontend/src/components/Layout.tsx:15`);
  the screen `<h1>` reads **`Review`** (`frontend/src/routes/Review.tsx:86`);
  the panel heading inside the carousel editor reads **`Your carousel`**
  (`frontend/src/components/PublicationPanel.tsx:293`). The route stays
  `/review` in every option — this is copy only, no migrations, no A13.
- **Options** (each is a branch off `9a2f7c8`, one commit each, all `npm run
  build` clean — apply with a single `git cherry-pick`):

  | Option | Tab label | Panel heading | Branch |
  | --- | --- | --- | --- |
  | A | `Review & Download` | `Your carousel` (unchanged) | `nam06-option-a-review-download` (`606f8a3`) |
  | B | `Review & Approve` | `Your carousel, ready to download` | `nam06-option-b-review-approve` (`008653b`) |
  | C | `Review & Download` | `Your carousel — download it here` | `nam06-option-c-preview-download` (`1c2e7d4`) |

  Rationale, grounded in this project's own settled vocabulary:
  - **A** names the two user actions in the doc's own words, keeps the
    already-shipped "Your carousel" heading, and matches the plain-user tone
    D-1 settled ("Topics"). No new wording introduced anywhere.
  - **B** emphasises approval because that is the step's purpose per FLOW-03
    (approve before export) and puts "download" on the panel itself, right
    next to the Download button it describes.
  - **C** is the strongest "where do I download" answer: the heading points
    at the download control, while the tab stays minimal. Slightly more
    conversational ("— download it here"), which is a tone decision for
    Χάρης, not a consistency one.

- **Responsible:** Χάρης decides; developer applies the chosen branch.
- **Done when:** Option B applied (`b05e9fc`), pushed to
  `phase6-frontend-binding`, and confirmed live via Playwright as
  `hzafeiris@f-in.eu` on `cues-tca.netlify.app`, 2026-09-15: nav tab and
  page `<h1>` both read "Review & Approve", panel heading on a selected
  carousel item reads "Your carousel, ready to download", no console/page
  errors. The two unused option branches
  (`nam06-option-a-review-download`, `nam06-option-c-preview-download`)
  have been deleted. **NAM-06 is fully closed.**

### 2.2 Simplification of the interface

#### UI-01 — the scoring engine leaves the interface
- **Required:** the model choice and scoring-engine controls are not shown to
  the user. Scoring keeps working; internal parameters stay configurable.
- **Status:** **DONE.** Implemented (`0202db7`), verified on the production URL
  as `demo.editor@f-in.eu` on 2026-09-14, and present in the tester's build.
- **How it was done, and why it matters:** the fields were removed from the form
  **and from the UPDATE statement**, not merely hidden. A form that still writes
  a field it no longer shows will overwrite a value changed elsewhere with
  whatever it loaded. `frontend/src/routes/Objective.tsx` can no longer touch
  `configurations.scoring_model`, `.scoring_model_snapshot` or
  `.aggregation_strategy`.
- **Superseded:** an earlier proposal to keep the control for admins only. The
  final agreement was removal.
- **Carry-over risk, recorded in the code where the control used to be:**
  `scoring_model_snapshot` is sent to OpenAI verbatim. A wrong value does not
  fail on save — it fails silently on every subsequent score. Editing it by hand
  in SQL or the dashboard now happens without the guard-rail the dropdown gave.
- **Not approved:** support for Claude or other providers (see LATER-04).

#### UI-02 — `Tone` and `Audience` become dropdowns
- **Required:** replace entirely free text with a small set of appropriate
  options.
- **Status:** **IMPLEMENTED and VERIFIED in the running app, 2026-09-15.**
  Χάρης confirmed shipping the proposed lists as-is (2026-09-15). Both fields
  are now a `SelectField` closed dropdown in `frontend/src/routes/Objective.tsx`
  (`cc3dab0`). An out-of-list or empty stored value is kept/shown rather than
  silently swapped — this needed a follow-up fix in the same session: the
  first version didn't render a blank option for the never-configured (`''`)
  case, so the select would visually default to the first list item while the
  real stored value stayed empty. Fixed before commit. **The specific fix was
  re-verified live this session**, against a `configurations` row seeded with
  `voice_tone`/`voice_audience` both NULL (the never-configured case the bug
  was about): both selects correctly show and have selected "Not set" — the
  bug does not reproduce. Full option lists confirmed present and in order for
  both fields.
- **Options shipped, per confirmed proposal:**
  - *Tone:* Informative · Analytical · Practical · Authoritative ·
    Conversational
  - *Audience:* Industry professionals · Policy and regulators ·
    Business decision-makers · General public
- **Dependencies:** none technically; option list confirmed 2026-09-15.
- **Responsible:** Χάρης/Theocharis confirm the lists; developer implements.
- **Done when:** both are closed lists, an out-of-list stored value still
  displays, and saving does not alter the other Voice fields. *(Met in code;
  not yet exercised against the running app.)*

#### UI-03 — `Save edits` must be easy to see
- **Required:** the control is visually distinct enough not to be missed.
- **Status:** **IMPLEMENTED, still not verified in the running app.** Reaching
  this control needs an actual generated result to edit (a row in
  `cluster_generation_results`/`_reviews`), which needs a real run through
  score → anonymize → cluster → generate — i.e. live OpenAI/RapidAPI calls.
  That was out of scope for this session's verification pass (no API keys
  configured locally, and running paid calls just to click through a save
  button wasn't judged worth the cost — see ACC-04 on keeping trial
  consumption attributable). Review's *empty* state was confirmed correct
  (correct heading, correct "Topics view" cross-link, no console errors); the
  editor and its Save button were not reached. Both Review.tsx
  editors (the carousel/post path and the legacy-asset path) now switch the
  button to `variant="primary"` with a drop shadow when there are unsaved
  changes (`cc3dab0`). A first attempt also made the button `sticky` to the
  viewport bottom while dirty; a review pass caught that this had no proper
  scroll container and could visually overlap the notes field and
  Approve/Reject buttons scrolling underneath it, so `sticky` was dropped —
  prominence comes from color/shadow only, not repositioning.
- **This got more urgent, not less.** The Review screen was restructured in
  CAR-01 and the panel above the button is now long: the user edits at the top
  and the save control is far below. The risk is losing work, not aesthetics.
- **Dependencies:** none.
- **Responsible:** developer.
- **Done when:** the control is visually primary when there are unsaved changes,
  and an editor who has typed something cannot plausibly miss it. *(Color/shadow
  change is in code; whether it's enough to "not plausibly miss" on the long
  restructured panel is a judgment call worth confirming against the running
  app, not just trusting the diff.)*

#### UI-04 — decide the fate of `Review notes`
- **Required:** either the purpose is explained clearly in the interface, or the
  field is simplified/removed from the flow.
- **Status:** **DECIDED and IMPLEMENTED, not verified in the running app —
  same reason as UI-03.** The relabelled text lives inside the Review editor,
  which needs a real generated result to reach; not clicked through this
  session. Χάρης
  confirmed: keep the field, relabelled (2026-09-15). Both occurrences in
  `Review.tsx` now read "Why you approved or rejected this (visible here
  only)" instead of "Review notes" (`cc3dab0`), exactly the wording this
  document recommended. Investigated on 2026-09-15; the facts behind that
  recommendation:
  - Written to `cluster_generation_reviews.approval_notes` when a result is
    approved or rejected (`Review.tsx:377`).
  - Read back only into the same screen when that result is reopened
    (`Review.tsx:281`).
  - **Nothing consumes them** for generated results — no Edge Function reads
    them, no prompt receives them, and the generated-content export does not
    include them.
  - They *are* included in the **legacy asset** export
    (`frontend/src/lib/exporters.ts:74`), which is a different, older path.
- **So the honest description today is:** a private note to yourself about why
  you approved or rejected something, visible only on that item.
- **Recommendation, agreed and applied:** keep the field and label it for what
  it is — "Why you approved or rejected this (visible here only)". It costs one
  line and removes the confusion; removing it would delete an audit trail that
  `0017` deliberately created.
- **Not requested:** any mechanism that learns from the notes, and any deletion
  of historical data.
- **Responsible:** Χάρης decides; developer applies.

### 2.3 The Generate → Review → Export flow

#### FLOW-01 — simplify the separate `Generate` tab
- **Required direction:** Theocharis questions whether a separate Generate tab
  earns its place. Χάρης undertook to examine having generation lead **directly
  to Review**.
- **This is a direction for simplification, not a finalised screen layout.**
  A concrete proposal is required before implementation.
- **Status:** **IMPLEMENTED and VERIFIED against production, 2026-09-15** —
  see CHK-05. Χάρης approved D-5 (move Generate's content to Topics and
  Review). Applied exactly as proposed below; `npm run build` clean; live
  verification recorded under CHK-05. **Deployed to cues-tca.netlify.app
  2026-09-15** — pushed `phase6-frontend-binding` (`8e03c9e..78975cd`);
  Netlify's Git-connected build picked it up, now serving bundle
  `index-DFrWsv4w.js` (hash matches local `npm run build`), Generate nav
  gone, "view in Topics" present in the live bundle.
- **What the screen actually is today**, so the proposal is grounded:
  `frontend/src/routes/Generate.tsx` is **read-only**. Its own header comment
  says so: it lists generation *requests* with timestamp and status, and the
  action itself lives on the Clusters screen. It reads `post_output` /
  `carousel_output` — the **model's originals** — and never `edited_output`.
  Two details worth knowing before judging whether anything is lost: Review's
  empty state already says "run a generation from the Topics view" (so Review
  already points at Topics as the home of generation), and the Topics run
  selector already shows "· N generated" per run (so a count already exists
  there). The Generate tab's only unique content is the *list of requests
  with status/errors* and the *model originals read back from the database*.
- **Design proposal (drafted 2026-09-15 — awaiting approval):** remove the
  Generate tab from the navigation and move its two jobs — the request list
  (status/errors) and the model-original results — into a collapsible
  "Generation history" disclosure on the Topics screen, plus a link from each
  Review item back to the request that produced it. Nothing is deleted from
  the database; this is a navigation change. Concrete shape:
  1. **Nav + routing.** Remove `{ to: '/generate', label: 'Generate' }` from
     `frontend/src/components/Layout.tsx` (line 14) and the `/generate` route
     + its import from `frontend/src/App.tsx` (lines 9 and 73). The
     `frontend/src/routes/Generate.tsx` route component then becomes dead
     code and is deleted — its shared rendering (`GenerationResultCard`,
     `GenerationErrorList`) lives in `frontend/src/components/generation.tsx`,
     which Topics already imports, so nothing rendering-related is lost with
     the file.
  2. **Generation history on Topics.** Add a collapsed disclosure at the
     bottom of `frontend/src/routes/Clusters.tsx` (below the two existing
     generation blocks) titled "Generation history", rendering the same
     request list the Generate tab shows today — timestamp, status badge
     (completed/failed), cluster count, output types, error message — and,
     per request, the model originals + errors via the already-imported
     `GenerationResultCard` / `GenerationErrorList`. It is scoped to the
     **selected run** by default, so the existing run selector doubles as the
     history filter and no new control is added.
  3. **Review → request link.** Add a one-line link in the review detail
     header ("Request {timestamp} — {status}", opening the history entry for
     the request behind that draft). The join already exists in Review's own
     query (`cluster_generation_results` → `cluster_generation_requests`); no
     new data is read.
  4. **Settings `reaches` badges.** The Settings screen's `StageHeader` badges
     currently name "Generate" as the screen a change reaches
     (`frontend/src/routes/Objective.tsx`: stage 1 reaches
     `['Rating', 'Topics', 'Generate']`, stage 4 reaches `['Generate']`).
     With the tab gone, stage 1 becomes `['Rating', 'Topics']` and stage 4
     becomes `['Topics']`, and the `Generate` key is dropped from
     `STAGE_TONES` — the badge must name a screen on the nav bar, per
     `StageHeader`'s own comment.
- **FLOW-03 preservation checklist** — each capability, and where it lives
  after the change:
  - *Content generation* — Topics' "Create a post and carousel" and (when
    `PER_CLUSTER_GENERATION` is re-enabled) "Generate editorial copy". Unchanged.
  - *Editing* — Review's `PostOutputEditor` / `CarouselOutputEditor` and the
    image panel. Unchanged.
  - *Saving changes* — Review's Save-edits control (UI-03) and regenerate. Unchanged.
  - *Human approval* — Review's Approve/Reject. Unchanged.
  - *Model originals + request status/errors* — moved verbatim from the
    Generate tab to the Topics "Generation history" disclosure. Nothing lost.
- **Files touched at implementation** (so the size of the change is explicit
  before approval): `Layout.tsx`, `App.tsx`, `routes/Generate.tsx` (deleted),
  `routes/Clusters.tsx`, `routes/Review.tsx`, `routes/Objective.tsx`. No
  `supabase/` changes; no migrations.
- **Open question for Χάρης:** whether the history disclosure shows only the
  selected run (proposed default) or all runs with its own filter.
- **Responsible:** developer proposes; Χάρης approves; then implement.
- **Done when:** an ordinary user can get from "make me a draft" to "approve it"
  without visiting a screen that does nothing, and no capability listed in
  FLOW-03 was lost. **Met 2026-09-15 — CHK-05 passed against production.**

#### FLOW-02 — export must reflect the final approved version
- **Required:** what is exported is the final content, not superseded content.
- **Status:** **VERIFIED ALREADY TRUE** for saved edits. Investigated
  2026-09-15: `frontend/src/routes/Export.tsx:210` resolves
  `edited_output ?? original`, so a saved editorial change is what gets
  exported. Export defaults its filter to `approved` (`Export.tsx:40`).
- **Therefore:** *Generate and Export can legitimately differ, because Generate
  shows the model's original and Export shows the approved result. That is by
  design and is not a bug* — this was agreed explicitly.
- **Residual risk to check, not assumed:** unsaved edits in Review are not in
  `edited_output`, so an editor who edits and exports without pressing Save gets
  the previous content. That is what UI-03 is for.
- **Responsible:** developer runs CHK-02.
- **Done when:** CHK-02 passes and the difference between Generate and Export is
  explained in the guide (DOC-04).

#### FLOW-03 — capabilities that must survive any simplification
- **Required:** content generation, editing, saving changes, human approval.
- **Status:** constraint, not a task. Cite it in review of FLOW-01.

### 2.4 Carousel and images

#### CAR-01 — the image step is prominent
- **Required:** the critical step of seeing and downloading the images has a
  clear title, position and visual weight.
- **Status:** **DONE** as an interface change; **labels still open** (NAM-06).
  Implemented (`5523b58`), verified on production as `demo.editor@f-in.eu` on
  2026-09-14, present in the tester's build.
- **What changed:** `SlideDownload.tsx` became
  `frontend/src/components/PublicationPanel.tsx`. Measured before: 118×118px
  thumbnails roughly 11,500px down the detail pane, below the raw citation
  links, under the heading "Download as slides". Measured after on production:
  the panel starts at 228px with a 510px slide. Review now opens with the
  finished post — title, caption and CTA as the accompanying words, the slide, a
  counter, swipe dots — then the editing bench for the slide currently shown,
  then the publication's own text.
- **Note for whoever touches it:** both bands read and write the same draft, so
  editing below changes the post above once the copy settles. There is
  deliberately **no second place** to edit slide text; `CarouselOutputEditor` is
  no longer used on this screen.

#### CAR-02 — make it clear when an image is being produced or updated
- **Required:** the user is clearly informed that image creation/update is in
  progress. The delay was considered acceptable; a faster, more expensive model
  was **not** requested.
- **Status:** **IMPLEMENTED, not yet verified in the running app, 2026-09-15.**
  Reviewed `PublicationPanel.tsx` against this requirement. The progress
  indication itself was already sufficient and needed no change: "Redrawing for
  your edits…" while text is being redrawn, a "Drawing N of M…" status line, the
  generate button switching to "Generating…" while busy, and per-slide "Drawing…"
  / "Failed to draw" states. **Found one real violation of the explicit
  instruction below:** the quality `<select>` showed "low — about 15s a slide"
  and "medium — about 60s a slide" — numbers that do not exist anywhere in this
  repo. The only timing note in `docs/SESSION_HANDOFF.md` (session 20, on
  `supabase/functions/slide-images/`) says generation takes "15-60s" as a single
  un-tiered range, given as a design rationale for one-request-per-slide, not as
  a measured per-quality-tier figure. `quality` is passed straight through to
  the OpenAI images API server-side with no timing code anywhere. Fixed: the
  dropdown now reads "low — fastest" / "medium" / "high — slowest" — relative
  ordering only, no invented numbers.
- **Explicit instruction:** the "10 seconds" mentioned in conversation is **not
  a measured figure and must not be presented as one.** Any duration shown to a
  user or written in the guide needs a real measurement behind it. The only
  measured figures in this project are session 20's image-generation timings —
  see `docs/SESSION_HANDOFF.md`, session 20 — and they are per-image generation
  costs and durations, not page-level waits, and not broken down by quality tier.
- **Responsible:** developer.
- **Done when:** a user who triggers image generation or an edit always sees
  that something is happening, and no unmeasured duration is claimed anywhere.
  *(Both halves are true in code now. Not yet clicked through in a running app —
  same constraint as UI-03/UI-04: needs a real generated result to reach the
  panel at all.)*

#### CAR-03 — markdown is not painted into the images
- **Required:** emphasis markers from the generator must not appear in the PNGs.
- **Status:** **DONE.** Implemented (`30368b2`), verified end-to-end in the
  running application, present in the tester's build.
- **Origin:** found while making the slides large enough to read; not raised by
  Theocharis. `stripEmphasis()` in `frontend/src/lib/slides.ts`.
- **Two properties not to undo:** the closing-marker boundary is "not a word
  character", not a list of punctuation — the first attempt listed punctuation
  and missed an em dash, which is what closes `*connections*` on slide 7 of a
  real publication. And there is deliberately **no sweep for leftover unpaired
  markers**, because the one that was tried deleted the trailing asterisks of a
  partly-masked name, which is a word rather than notation.
- **Related:** the generator used to be *asked* for markdown; **done 2026-09-15**
  — see DOC-05. `stripEmphasis` is kept regardless, as the guard for
  pre-change output and any emphasis a model emits anyway.

#### CAR-04 — explain Design Template versus AI images
- **Required:** the guide makes the difference understandable: AI image
  generation is based on the slide text and **is charged**; Design Template is
  immediate, uses no AI and carries no such charge.
- **Status:** **claims confirmed against code, 2026-09-15.** The guide text is
  still Χάρης/Theocharis's half. Technical confirmation:
  - *"Based on the slide text"* — `slide-images/prompt.ts:73` builds the image
    subject from `slide.heading` + `slide.body` (`subjectFrom`, capped at 320
    chars) and hands it to `gpt-image-2-2026-04-21` (pinned, `IMAGE_MODEL`).
  - *"Is charged"* — the AI variant is one paid `gpt-image` call per slide
    (`slide-images/index.ts` → `callOpenAiImage`), and each call writes a
    `slide_image_requests` attribution row; the renderer buys one per slide and
    reuses it on text edits (`slideExport.ts` header).
  - *"Design Template is immediate, uses no AI, no charge"* — the `'flat'`
    variant is drawn entirely by `lib/slides.ts` ("Free, instant, offline" in
    `slideExport.ts`), no network call. The UI already states this:
    "Designed template — Free and instant." vs "AI background image — One
    generated picture per slide." (`PublicationPanel.tsx` background fieldset).
- **Responsible:** Χάρης/Theocharis for the guide text; developer confirms the
  technical claims against `frontend/src/lib/slideExport.ts` and
  `supabase/functions/slide-images/`.

#### FLD-01 — what `Caption`, `Title` and `CTA` actually do
- **Required:** establish what each field does, how they differ, where they
  appear, and whether they are used in export. If useful, explain clearly in the
  interface and guide. If redundant, propose simplification after checking
  dependencies.
- **Status:** **INVESTIGATED 2026-09-15.** The meeting did not establish this and
  verbal guesses were explicitly not to be adopted as specification. These are
  read from the code:

  | Field | Drawn on the images? | In Markdown/DOCX export? |
  | --- | --- | --- |
  | `title` | **Yes** — footer of every slide except the first (`slides.ts`, `drawFooter`) | Yes, as the H1 (`exporters.ts:109`, `docx.ts:112`) |
  | `caption` | No | Yes, as a paragraph after the slides (`exporters.ts:113`, `docx.ts:123`) |
  | `cta` | No | Yes, emphasised at the end (`exporters.ts:113`, `docx.ts:124`) |

  Each slide's `heading` and `body` are drawn on its own image and exported as
  H2 + text. So `caption` and `cta` are **the words that accompany the images**
  when the carousel is posted — which is how `PublicationPanel.tsx` now presents
  them, above the slide, in the post frame.
- **Conclusion:** all three are used and none is orphaned. The problem is that
  nothing told the user what they were for.
- **Status:** **IMPLEMENTED for the interface, not yet verified, 2026-09-15.**
  Added a one-line hint under each of Title/Caption/CTA in
  `PublicationPanel.tsx`'s "Post text" section, stating plainly whether it's
  drawn on the images or export/post-only — directly from the table above. No
  second editor surface exists to also fix: `CarouselOutputEditor` in
  `generation.tsx` is defined but confirmed unused (grep found zero call sites),
  matching CAR-01's own note that it was retired from this screen.
- **Remaining work:** the guide via DOC-01. Simplification is **not**
  recommended on this evidence.
- **Responsible:** developer for the interface hints; guide via DOC-01.

### 2.5 Access for TechnoAlimenti and the trial

#### ACC-01 — a plain user account on the FINT instance
- **Required:** give TechnoAlimenti a simple user account soon, **without admin
  rights** for the initial trial.
- **Status:** **DONE 2026-09-16.** `g.rivoltella@tecnoalimenti.com` created at
  Theocharis's request, role `editor`, `org = 'Tecnoalimenti'`, email
  pre-confirmed. **The password is deliberately not recorded here** — it was
  handed to the operator to pass on, like the demo accounts before it. There is
  therefore no self-service reset: use the Auth admin API or the dashboard.
  Verified live on the production URL as that account: signs in; the whole
  navigation is present; `ingest`, `cluster`, `generate` and `slide-images` all
  reach input validation (400, i.e. allowed); adding a source is refused (403);
  the Sources rows offer only Collect / Find names / Change lookback, with no
  Edit or Delete; Review offers Approve with no Danger zone.
  *(Earlier status, for the record: not created as of 2026-09-15.)* What exists today: three accounts
  (`hzafeiris@f-in.eu` admin, `demo.admin@f-in.eu` admin, `demo.editor@f-in.eu`
  editor). The `editor` role can run the whole workflow as of session 21.
- **Dependencies:** none technical.
- **Responsible:** Χάρης.
- **Done when:** a named TechnoAlimenti account exists with role `editor`, its
  credentials are delivered, and the recipient can complete the flow.

#### ACC-02 — the team adds sources during the trial
- **Required:** for the initial period the team adds the sources for the
  partner. Full add/edit/delete of Sources for the plain user was **not** agreed.
- **Status:** **ALREADY THE CASE — verified** against the live database in
  session 21: inserting a source is admin-only (RLS), renaming and changing
  url/type/company are blocked by the `0025` trigger, deletion is admin-only via
  `purge_source` (`0026`). An editor can change `lookback_days` and the `enabled`
  switch, which is by design.
- **Action:** none, beyond not regressing it. Covered by CHK-04.

#### ACC-03 — the trial period and cost cover
- **Required:** roughly one month of controlled use, with FINT covering the cost
  initially.
- **Status:** **ORGANISATIONAL PENDING — no dates and no consumption limit have
  been set.** Do not implement any limit as though a number had been agreed.
- **Responsible:** Χάρης.

#### ACC-04 — consumption must be distinguishable and documentable
- **Required:** it must be possible to tell FINT's consumption apart from
  TechnoAlimenti's, and to document it.
- **Explicitly not required:** a billing dashboard or a payments system. Do not
  turn this into one.
- **Status:** **INVESTIGATED 2026-09-15 — the per-operation audit is written;
  the gap is named; implementation follows.** What the investigation found
  (verified against `supabase/migrations/*.sql` and the six functions' code,
  not the doc's own earlier claims):
  - **LinkedIn collection** — attributed. `ingest_runs` has
    `triggered_by`/`triggered_by_email` (`0003_ingest.sql`), populated by
    `ingest/runs.ts` from the resolved actor; `provider_requests` is a volume
    proxy.
  - **Scoring** — recorded but **not** attributable. `scoring_requests`,
    `scoring_job_state`, `scoring_results` (`0005`) have no attribution
    column; `score-worker/index.ts` resolves `authenticate()` into an `actor`
    used only for the batch cap, never persisted. `scoring_results.
    provider_response` carries the raw OpenAI response (token usage) per row,
    but with no caller column it cannot be summed per user.
  - **Anonymisation** — recorded but **not** attributable. Same shape as
    scoring: `anonymize_results`/`anonymize_job_state` (`0014`) have no
    attribution column, and `anonymize-worker/index.ts` discards the actor.
  - **Clustering** — `clustering_runs.created_by` exists (`0015`) and is
    populated via `(select auth.uid())` inside `create_clustering_run()`, but
    it is **always NULL in practice**: `cluster/index.ts` calls
    `authenticate()` and discards the result, then writes through the
    service-role client, under which `auth.uid()` is null.
  - **Generation** — same bug as clustering. `cluster_generation_requests.
    created_by` (`0016`) is schema-ready but always NULL, because
    `generate/index.ts` discards the actor and uses the service-role client.
    The doc's earlier statement "generation requests are attributed to the
    caller" is **false as currently wired**.
  - **Slide images** — **nothing recorded.** `slide-images/index.ts` is
    deliberately stateless (its own header: "WHY NOTHING IS STORED"); the
    only trace is Supabase platform logs.
  - **FINT vs TechnoAlimenti** — `public.editors` (`0002`) has
    `user_id, email, full_name, role` and **no org/domain column**, so even
    where a caller is captured (ingest), attributing to an organisation
    requires manual email-domain reading.
- **Minimal fix, implemented (migration `0029` + function threading):**
  `editors.org` column; `scoring_requests.created_by` + `scoring_results.
  triggered_by`/`triggered_by_email`; `anonymize_results.triggered_by`/
  `triggered_by_email`; threading the already-resolved `actor` into
  `create_clustering_run`/`create_cluster_generation_request` (explicit
  `p_created_by` argument, not `auth.uid()` under a service-role session);
  and a new `slide_image_requests` log table written by `slide-images`. No
  UI, no dashboard — every paid path becomes attributable to a caller, and
  callers to an org via `editors.org`.
- **Applied and proven, 2026-09-16.** Migration `0029` was applied to production
  and all five affected functions redeployed (`score-worker` v12,
  `anonymize-worker` v13, `cluster` v7, `slide-images` v3, `generate` already
  v7). `editors.org` is now populated for every account: `FINT` for the three
  `@f-in.eu` accounts, `Tecnoalimenti` for the new one — without which
  attribution reaches a person but not an organisation, which was the point.
  Proven end to end on live data: a real generation is attributed to its caller
  via `cluster_generation_requests.created_by` (previously always NULL), and six
  scoring results carry `triggered_by` naming the Tecnoalimenti account (that
  path previously recorded nothing at all).
- **Responsible:** developer investigates and reports; Χάρης decides what, if
  anything, to build.
- **Done when:** a short written answer exists saying, per paid operation, what
  is recorded and by whom it can be attributed — and any gap is named.
  *(The answer above is that written record; the gap-filling migration and
  function changes are the implementation of it.)*

#### ACC-05 — after the trial
- Feedback is gathered and what can be incorporated is incorporated. A separate
  instance/admin for TechnoAlimenti, with its own billing, is then **under
  consideration**. The payment mechanism remains open.
- **Status:** later. No work now.

### 2.6 Guide and delivery

#### DOC-01 — the guide follows the release, not the other way round
- **Agreed sequence:** (1) the changes are made; (2) Χάρης tells Theocharis what
  the release contains; (3) Theocharis adapts/translates the guide into English
  and sends it together with the account.
- **Consequence for planning:** every naming task (NAM-01…NAM-06) must be
  finished and deployed **before** step 2, because the guide's screenshots show
  the navigation bar.
- **Status:** blocked on the naming tasks.
- **Responsible:** Χάρης (release note), Theocharis (guide).

#### DOC-02 — keep recording guide drift
- `docs/user-guide-corrections.md` already holds one correction: the guide says
  the difference between the two roles is "actions that change the configuration
  or delete permanently", and **configuration is not admin-only** — verified
  live. Add to that file rather than to chat.

#### DOC-03 — scoring is ten posts per click
- **Verified 2026-09-15:** `supabase/functions/score-worker/index.ts` sets
  `DEFAULT_BATCH_SIZE = 10` and caps browser-triggered runs at that same value
  (`MANUAL_BATCH_CAP`). So a manual click processes **at most ten** posts.
  Theocharis's "(about 10)" annotation is correct and can be stated exactly.
- **No change to the batch size was requested.**

#### DOC-04 — a chapter explaining the flow
- **Required:** the guide should explain how sources, ratings, topics/clusters,
  slides, the post text and the export relate to one another, and what
  `approved` / `published` / `draft` / `rejected` mean.
- **Why:** ten of Theocharis's eleven comprehension questions are the same
  question — the relationship between the stages is not explained anywhere.
- **Status:** **DRAFTED 2026-09-15** — technical content written to
  `docs/flow-guide-draft.md` (developer half of the task; not committed as of
  writing). Theocharis's adaptation/translation into the Word guide is still
  his half, and is still blocked on D-2 for the final nav labels.
- **Responsible:** developer drafts the technical content; Theocharis writes the
  guide.

#### DOC-05 — stop asking the generator for markdown
- **Required (proposed, not agreed):** the carousel prompt in
  `supabase/functions/generate/` asks for emphasis the renderer cannot draw.
  CAR-03 strips it at render time, which fixes every publication that already
  exists — which is why it was done there first — but the prompt could stop
  producing it.
- **Status:** **DONE 2026-09-15.** Both prompts (`buildGenerationPrompt` and
  `buildPublicationPrompt`) now end their Rules with an explicit plain-text
  rule: no markdown emphasis — the post and slide text is drawn verbatim and
  cannot render those markers. Provenance versions bumped so the change is
  traceable in `cluster_generation_results`: `generate_v3` → `generate_v4`,
  `publication_v1` → `publication_v2`. Two new assertions pin the rule in
  `prompt_test.ts` and `publication_prompt_test.ts`; the full generate suite
  passes (22 passed, 1 ignored). Deployed to production — `generate` is now
  **v7, ACTIVE**. CAR-03's `stripEmphasis` is deliberately kept — it still
  guards text generated before this prompt change and any emphasis a model
  emits anyway.

---

## 3. Clarifications to keep — things that are **not** bugs or tasks

Recorded so nobody spends time on them:

- **`Change lookback` already existed.** Theocharis had not noticed it and
  acknowledged this. Not a confirmed functional bug.
- **A `Collect` problem was reported fixed by Χάρης.** **TO CONFIRM:** which
  version contains that fix. Separately, session 21 found and deployed a
  different cause of Collect failing — every Edge Function required an `admin`
  role, so a plain editor could run nothing; `_shared/auth.ts` now requires only
  presence on the `editors` allowlist, and all seven functions were redeployed.
  **Establish whether these are the same issue or two before repeating work.**
- **`Find Names` returned no new results in the test**, without demonstrating a
  malfunction. The observation that messages disappear quickly is a **usability
  check**, not a documented bug. Session 21 did fix a separate, real problem
  here: failures showed the generic "Edge Function returned a non-2xx status
  code" instead of the server's own sentence (`frontend/src/lib/functionError.ts`).
- **Clustering stays.** The `minimum cluster size = 1` case was discussed to
  understand a possible use, **not** as a decision to remove clustering or to
  change the default.
- **Export was tried by Theocharis and reported working.** That is not an
  exhaustive test of the application. His testing was done as a plain user,
  mainly for comprehension and usability.
- **No automatic publishing** to LinkedIn or any other platform was requested.

---

## 4. Deferred ideas — not for implementation now

Record only. Revisit if testers ask.

- **LATER-01** — less text per slide, a length setting, or an LLM shortening
  function. **No word count was agreed.**
- **LATER-02** — an extra image prompt per slide. Explicitly **not now**;
  reconsider only if feedback asks for it.
- **LATER-03** — more colours or design templates. An exploratory question with
  no agreement to implement.
- **LATER-04** — support for other models or providers, including Claude. Only
  after a specific need.
- **LATER-05** — automatic contradiction checking between Themes and the
  Editorial Brief. Discussed with no change requested.
- **LATER-06** — full-screen slide presentation with arrow keys, and a
  two-column layout on wide screens. Proposed and deliberately left out of the
  CAR-01 work.

---

## 5. Targeted verification

Use what already exists. **Do not start a separate testing project.** Prefer the
Design Template variant for anything involving slides — it is free and needs no
provider call.

What already exists: 81 Deno tests for `ingest` and 24 for `slide-images`
(run instructions in `docs/SESSION_HANDOFF.md`, session 21 — note the documented
`docker run` omits `RAPIDAPI_KEY` and `INGEST_INTERNAL_SECRET`, and 19 of 81
tests fail confusingly without them).

#### CHK-01 — saving edits in Review
Edit a slide heading and a body, press Save, reload the page, reopen the same
result. The edit must still be there and the item must be marked as edited.
Then check the model's original is still shown separately.
- **Status: VERIFIED against production, 2026-09-15**, signed in as
  `hzafeiris@f-in.eu` (admin — `demo.editor@f-in.eu`'s password was not
  available this session; CHK-01/02/03 don't depend on role, only CHK-04
  does). Result `55cab6c5-500d-4b69-9f5c-634122590cd1` (carousel, already had
  a genuine prior edit — "The shared story" → "The shared full story"). Drove
  the browser with Playwright against the local dev server pointed at
  production Supabase. Appended a marker to the Heading field, confirmed
  "Save edits" went from disabled to enabled the moment the field changed,
  clicked Save, reloaded the page from scratch, reopened the same result: the
  marker was still there. Cleaned the marker back out afterward with a second
  edit/save cycle, confirmed by direct SQL read of `edited_output`. Zero
  console errors throughout. The model's original stayed visibly separate and
  unaltered ("Generated original" panel at the bottom of Review) — see CHK-02
  for the same fact confirmed from the Generate screen's side.

#### CHK-02 — export matches the final approved content
Take an approved carousel that has been edited. Export it as Markdown and as
Word. Both must contain the **edited** heading and body, the `title` as the
first heading, and the `caption` and `cta` at the end. Confirm the Generate
screen still shows the model's original for the same item — that difference is
expected and must not be "fixed".
- **Status: VERIFIED against production, 2026-09-15.** Same result as CHK-01.
  Approved it via the live Approve button (user confirmed this explicitly,
  since it changes shared production state — attribution recorded via
  `approved_by`/`approval_timestamp` in `cluster_generation_reviews`).
  Downloaded the bundled "Download all" Markdown and DOCX exports from the
  Export screen (default filter is already `approved`, confirming FLOW-02's
  claim). Both files contain the **edited** heading ("The shared full
  story…"), not the original — confirmed by grepping the raw `.md` and by
  unzipping the `.docx` and grepping `word/document.xml`. Content order in the
  Markdown matches the doc: `title` as `# H1` first, slide headings as `##`,
  caption and CTA at the end (CTA rendered bold — that's the exporter's own
  emphasis, not a CAR-03 regression; CAR-03 only concerns text painted into
  images, not the Markdown/DOCX text exports, which are supposed to carry
  Markdown syntax). Then opened Generate → the same request (`2026-09-03
  23:03`, matching the result's `created_at`) → confirmed it shows "The
  shared story: trust…" — the **original**, not the edit. Generate and Export
  differing on the same item is now empirically confirmed, not just argued
  from reading `Export.tsx:210`.

#### CHK-03 — carousel download
With the Design Template variant, download all slides. Confirm one PNG per
slide, 1080×1080, in reading order, and that the words on the images match the
approved text exactly — including that no `**` markers appear (CAR-03).
- **Status: VERIFIED against production, 2026-09-15.** Same result, Design
  Template variant (the default, free — no provider call). "Download 7
  slides" produced 7 files, `slide-01.png`…`slide-07.png`, each confirmed
  1080×1080 PNG via `file`. Slide 1 visually confirmed to show the edited
  heading exactly ("The shared full story: trust is built…"), no title/footer
  (correct — title is only in the footer of every slide *except* the first,
  per FLD-01's table). Slide 4 confirmed the footer does carry the title
  ("A system view of trust: logistics + controls + safety + talent"). Ran all
  7 PNGs through `tesseract` OCR and grepped for `*` — **zero asterisks found
  on any slide**, confirming CAR-03 holds for this carousel.

#### CHK-04 — plain-user permissions
Signed in as an `editor` account, confirm: the whole workflow runs; lookback and
the enabled switch can be changed; adding, renaming and deleting a source are
refused; deleting generated copy is refused. Session 21 verified this live — the
purpose here is to confirm no regression after the naming and flow changes.
- **Status: verified at the database layer, 2026-09-15 (third session)** —
  `demo.editor@f-in.eu`'s real password still isn't available, so this
  wasn't driven through the live UI as that named account. Instead, a
  throwaway `role='editor'` account was created in the **local** Postgres
  (not production) and the five restrictions were exercised directly against
  RLS/triggers/functions by impersonating its JWT (`set_config
  ('request.jwt.claims', ...)`, `set local role authenticated` — the same
  mechanism PostgREST uses, so this is what the policies actually see, not a
  proxy for it):
  - Editor **can** update `sources.lookback_days` and `.enabled` — succeeded.
  - Editor **cannot** rename a source (`sources.name`/`.url`/etc.) — blocked
    by the `enforce_source_edit_scope` trigger (0025): `only an admin may
    change name, type, url, company_name, rapidapi_identifier or
    collection_frequency`.
  - Editor **cannot** add a source — blocked by RLS
    (`sources_insert_for_admins`, 0025): `new row violates row-level
    security policy`.
  - Editor **cannot** delete a source at all (admin included) — there is no
    delete policy or grant on `sources` for any authenticated role, by
    design (0002).
  - Editor **cannot** delete generated copy — `admin_delete_generation_result`
    (0027) raises `only an admin may delete generated copy` before it even
    looks up the row.
  - Control: `is_editor()` true, `is_admin()` false, and ordinary reads
    (`sources` select) still work for the editor — confirming the block is
    specific to the five restricted actions, not a broken session.
  All throwaway rows (auth user, editor, seeded source/post) were deleted
  after the test; nothing persisted, and production was not touched. This
  confirms the *mechanism* CHK-04 cares about is intact after this session's
  changes (none of which touched RLS/triggers/admin functions). It does not
  confirm the deployed frontend surfaces these refusals cleanly to a real
  editor (e.g. as a readable error rather than a raw exception) — that part
  still wants a real UI pass with `demo.editor@f-in.eu` at some point, but is
  no longer a blocker for anything in Track A.

#### CHK-05 — after any FLOW-01 change
Confirm nothing in FLOW-03 was lost: generation, editing, saving, approval.
- **Status: VERIFIED against production, 2026-09-15.** Signed in as
  `hzafeiris@f-in.eu` (admin), Playwright against the local dev server pointed
  at production Supabase (`bxaovkzemfyxrxbcqask`). Evidence:
  - Nav now reads Sources · Settings · Rating · Topics · Review & Approve ·
    Export — **Generate is gone**, zero console/page errors.
  - Topics shows the collapsed **Generation history** disclosure; expanding it
    lists the selected run's requests ("N requests for the selected run",
    "5 clusters · post + carousel", completed badges) and shows the model
    originals on selection.
  - Review detail shows **"Request 9/14/2026, 4:23:57 PM — completed"** with a
    **"view in Topics"** link; clicking it navigates to
    `/clusters?run=…&request=…`, opens the disclosure, and the linked request
    is pre-selected with its originals shown. Zero errors throughout.
  - FLOW-03 controls all present and rendering live: Topics' "Create a post
    and carousel", Review's Save edits / Approve / Reject / Regenerate.
  - Not re-exercised this session: a fresh *paid* generation run. FLOW-01 is a
    navigation change that did not touch the generation/editing/approval code
    paths (confirmed by diff), and CHK-01/02/03 already exercised save/approve/
    export against production rows — re-running a paid generation just to
    re-confirm unchanged code was judged against ACC-04's cost-attribution
    concern.

---

## 6. Open decisions

Short list. Each needs one answer, from the person named. **None of these blocks
the rest of the plan** — work around them in the order given in §7.

| # | Decision | Proposal | Who answers | Answered |
| --- | --- | --- | --- | --- |
| D-1 | Name for the `Clusters` tab (NAM-05) | `Topics` — avoids "publication" and does not collide with the scoring `Themes` | Χάρης | **Yes, 2026-09-15 — `Topics`, implemented in `cc3dab0`.** |
| D-2 | Labels for the review/download step (NAM-06) | Apply once D-1 is settled so the vocabulary is consistent | Χάρης | **Yes, 2026-09-15 — Option B** (`Review & Approve` / `Your carousel, ready to download`), applied `b05e9fc` and verified live. |
| D-3 | Keep or remove `Review notes` (UI-04) | Keep, relabelled to say it is a private note visible only there | Χάρης | **Yes, 2026-09-15 — keep + relabel, implemented in `cc3dab0`.** |
| D-4 | The `Tone` and `Audience` option lists (UI-02) | The sets proposed in UI-02 | Χάρης / Theocharis | **Yes, 2026-09-15 (Χάρης) — ship the proposed lists as-is, implemented in `cc3dab0`.** Theocharis has not separately confirmed; revisit if he pushes back during the trial. |
| D-5 | Whether `Generate` disappears from the navigation (FLOW-01) | Yes, moving its content to Clusters and Review | Χάρης, after seeing the proposal | **Yes, 2026-09-15 — implemented and verified live.** FLOW-01 applied and CHK-05 passed (see §2.3 FLOW-01 and §5 CHK-05). |
| D-6 | A new product name (NAM-03) | None proposed — not invented deliberately | Χάρης / Theocharis | No — still open, no name invented (correct per NAM-03). |
| D-7 | Trial dates and any consumption limit (ACC-03) | None proposed — organisational | Χάρης | No. |

---

## 7. Plan

Three tracks. Priorities marked **[proposed]** are this document's
recommendation; everything else follows an explicit agreement.

### Track A — before TechnoAlimenti gets the account

The account cannot usefully be sent before the guide, and the guide cannot be
written before the names settle. That is the critical path.

| Order | Task | Blocked by | Status |
| --- | --- | --- | --- |
| A1 | Reconciliation check (§0.2) — **do this first, always** | — | **Done, 2026-09-15.** No undocumented work found on any branch; working tree clean. |
| A2 | D-1, D-2 decided | Χάρης | **D-1 done** (`Topics`). **D-2 done** — Χάρης picked Option B, 2026-09-15. |
| A3 | NAM-01, NAM-02 — the two agreed renames | A2 for consistency of one pass | **Implemented, `cc3dab0`. Verified in the running app, 2026-09-15.** |
| A4 | NAM-04, NAM-05, NAM-06 — terminology and the create button | A2 | **NAM-04, NAM-05 implemented, `cc3dab0`.** NAM-05 verified; NAM-04's create-button text not reachable without clustered data (see UI-03 note). **NAM-06 done and verified live, `b05e9fc`** — see NAM-06's Status line. |
| A5 | NAM-03 — description says posts and carousels | — (name itself is D-6) | **Implemented, `cc3dab0`. Verified in the running app, 2026-09-15.** |
| A6 | UI-03 — `Save edits` visible **[proposed: do early, it risks lost work]** | — | **Implemented, `cc3dab0`. Verified against production, 2026-09-15 (second session)** — see CHK-01: button correctly goes disabled → enabled the instant the field changes. |
| A7 | UI-02 — Tone/Audience dropdowns | D-4 | **Implemented, `cc3dab0`. Verified in the running app, 2026-09-15** — including the specific empty-value fix. |
| A8 | UI-04 — Review notes | D-3 | **Implemented, `cc3dab0`. Verified against production, 2026-09-15 (second session)** — "Why you approved or rejected this (visible here only)" confirmed rendering live in Review. |
| A9 | CAR-02 — progress indication reviewed | — | **Implemented, `61fb237`.** Found and fixed one real violation (fabricated per-tier timings); progress indication itself was already adequate. Not yet re-verified live post-fix (the "N of M" / "Redrawing…" states were exercised implicitly during CHK-01/03, no console errors, but the quality-dropdown wording itself wasn't re-screenshotted). |
| A10 | FLD-01 — explain the three fields in the interface | A4 vocabulary | **Implemented, `61fb237`. Verified against production, 2026-09-15 (second session)** — all three hints (Title/Caption/CTA) confirmed rendering live in Review's Post text section. |
| A11 | CHK-01…CHK-04 | A3–A10 | **CHK-01, CHK-02, CHK-03 verified against production, 2026-09-15 (second session).** **CHK-04 verified at the database layer, 2026-09-15 (third session)** — see each check's own Status line in §5. CHK-04 still wants a real UI pass with `demo.editor@f-in.eu` eventually, but the underlying mechanism (RLS + triggers + admin functions) is confirmed intact and is no longer a blocker. |
| A12 | Deploy, then DOC-01 step 2: Χάρης tells Theocharis what the release contains | A11 | **Deployed, 2026-09-15 (third session).** `frontend-design-system` pushed to `origin`, fast-forward merged into `phase6-frontend-binding` (`162f80f..cd2b61f`, no conflicts), pushed — Netlify's Git-connected build picked it up automatically. `npm run build` verified clean locally before push. Confirmed live: cues-tca.netlify.app now serves bundle `index-7Ix5u0wk.js` (was `index-BJ5_C7wK.js`), page and both new assets return HTTP 200. DOC-01 step 2 (Χάρης tells Theocharis) not done — that is Χάρης's own action, not a developer task. |
| A13 | ACC-01 — create the account and send it with the guide | A12 | Not started. **Responsible: Χάρης** — not a developer task, do not attempt it. |

**A2–A8 code is committed (`cc3dab0`, `frontend-design-system`, unpushed) and
`npm run build` (tsc -b && vite build) passes clean.** Per §0.3's own
distinction — **update, 2026-09-15, second session:** NAM-01, NAM-02, NAM-03,
NAM-05, and UI-02 are now **verified** against a running local app (see each
task's own Status line above for what was actually clicked through). UI-03 and
UI-04 remain implemented-but-unverified — their controls live inside the
Review editor, which needs a real generated result (a live score → anonymize →
cluster → generate run) to reach; that wasn't done this session, see the note
under UI-03. NAM-04's exact "Create the carousel" button text is in the same
boat — it only renders once Topics has clustered data. **None of this is on
cues-tca.netlify.app yet** — deploy is still A12.

**Local dev environment note for whoever runs this next:** this session found
the local Supabase stack's migration history was stuck at 0016 — the tables
from 0017 onward (`cluster_generation_reviews` among them) were missing,
producing "Could not find the table ... in the schema cache" errors on Review.
This was **local Docker-volume drift, not a code bug** — `supabase migration
list --local` showed 0017–0028 applied to neither local nor remote in its
tracking table, even though the doc's own §0.1 says production is at 0028.
Fixed with `supabase db reset` (reapplies all 28 migrations from scratch,
confirmed clean). If you hit the same schema-cache error, reset first before
assuming it's a regression from this branch's changes. Note also: the ports
Supabase CLI defaults to (54321-54324) are shared with at least one other
local project on this machine (`protero`'s `supabase-local` stack) — `supabase
start` will fail with "port already allocated" if that one is up. This session
stopped protero's stack to free the ports (data preserved in its Docker
volume, `supabase stop --project-id supabase-local`, not destroyed) and left
cues's own stack running afterward, on request.

A follow-up code review on the same diff (before commit) caught and fixed two
real bugs from the first pass, worth knowing about for anyone touching this
area next:
- `SelectField` (Objective.tsx, new for UI-02) didn't render a blank option
  for a never-configured (`''`) Tone/Audience value, so the dropdown would
  silently *display* the first list item while the real stored value stayed
  empty — exactly the kind of silent-mismatch bug UI-02's own requirement
  was written to avoid. Fixed: an explicit "Not set" option now covers the
  empty case.
- The first version of UI-03 made the Save-edits button `sticky` while dirty.
  There was no scroll container for `sticky` to resolve against (the page
  scrolls, not the Card), so it pinned to the viewport and could visually
  overlap the notes field and Approve/Reject buttons scrolling underneath it.
  Dropped `sticky`; the button is now primary-colored + shadowed only, no
  repositioning.

FLOW-01 is deliberately **not** in Track A. It is the largest change with the
least settled shape, and shipping a half-decided navigation change to a first
external tester is the wrong risk. **[proposed]**

### Track B — during and after the trial

| Task | Note |
| --- | --- |
| FLOW-01 | **DONE 2026-09-15** — implemented, CHK-05 verified against production, and **deployed** (`index-DFrWsv4w.js`) |
| DOC-04 | The flow chapter; feeds the guide's next revision — **draft done** (`docs/flow-guide-draft.md`, committed `005646c`); Theocharis's adaptation/translation is his half |
| ACC-04 | **DONE 2026-09-15** — investigated, gap named, minimal fix implemented (migration `0029` + function threading, `cd2b61f`); no dashboard |
| DOC-05 | **DONE 2026-09-15** — both prompts forbid markdown emphasis; versions bumped to `generate_v4` / `publication_v2`; deployed (`generate` v7) |
| ACC-03 | Dates and limits, once agreed |
| Collect the trial feedback | Then re-plan |

### Track C — later

Everything in §4, plus ACC-05 (separate TechnoAlimenti instance and billing).

---

## 8. What this document does not know

Stated plainly rather than guessed:

- **Which changes Χάρης has already made.** He has said he has begun and has not
  reported all of them. Every "TODO" above is written on the assumption that
  nothing was done; §0.2 exists to correct that before work starts.
- **Whether the reported `Collect` fix is the same as session 21's** — see §3.
- **What the final product name should be** — not invented.
- **Trial dates and consumption limits** — not set.
- **Whether `Find Names` has a real defect** — the one test produced no new
  results, which is not evidence of a malfunction.

---

## 9. Trial observations, checked 2026-10-15

Nothing in the repository changed between 2026-09-16 (`b4707fe`) and this date:
no commits on any branch, and Netlify still serves `index-CHhKgSHU.js`, the
bundle built from `ef41ac7`. What follows is what the **live system** shows.

### 9.1 The trial ran, and the partner got through the whole flow unaided

`g.rivoltella@tecnoalimenti.com` used the product without help:

| | |
| --- | --- |
| Collections run by him | 3 — 2026-09-28 (×2) and 2026-10-02 |
| Generations | 3, all on 2026-09-28 within 13 minutes |
| Approvals after handover | 2 — 2026-09-28 and 2026-09-29 |
| Last activity of any kind | **2026-10-02** |

Corpus moved from 231 to **273 raw posts**, 272 scored, 40 generation results,
**7 approved, 0 rejected, 68 still draft**, across 15 clustering runs.

This is the thing session 21 could not get: an outside user who collected,
generated, read and approved on their own. The nominal one-month trial started
around 2026-09-16 and has therefore **elapsed**, and there has been **no
activity for roughly two weeks**. Why it stopped is the single most useful
thing still unknown — finished, blocked, or simply no further need. That
question belongs to Χάρης and Theocharis, not to the code.

### 9.2 There is no separation between FINT and Tecnoalimenti — by design

Asked directly: does the partner see different sources from everyone else? No.
Verified by signing in as both `g.rivoltella@tecnoalimenti.com` and
`demo.editor@f-in.eu` and comparing: **the same five sources, with identical
enabled flags and lookback values.**

The schema has no notion of separation at all, and this was checked rather than
assumed:

- **No `tenant_id`, `owner_id` or `workspace_id` column exists anywhere** in
  `public`. The only `org` column in the database is `editors.org`, added in
  `0029` for consumption attribution. **It filters nothing.**
- **No SELECT policy filters rows per user.** Every policy tests membership of
  the editors allowlist; passing it grants the whole dataset.

So the product is **single-tenant**: one shared workspace of sources, posts,
settings and drafts, with the only distinction being editor versus admin.

**The practical consequence, which is not a defect but is worth stating.** The
partner can change the relevance threshold, the editorial brief, the themes and
the sources, and those changes land on FINT's output too; the partner also sees
every FINT draft and approved text.

**This already happened.** All five sources carry `updated_at` of 2026-10-02 —
the day of the partner's last collection — and `configurations` was last
changed on 2026-09-28, the day they generated. Two values differ from the
September state recorded in session 22: *Fratelli Branca Distillerie* was
disabled and is now enabled, and *Tecnoalimenti*'s lookback went from 60 to 90.
There is **no audit trail on either table**, so who made those changes cannot be
proven — only that they were the sole active user on those days.

Nothing here needs fixing for the trial to continue as agreed. If shared
settings become a problem, permissions are the wrong tool: it needs either the
separate Tecnoalimenti instance already under consideration (**ACC-05**) or real
data separation, which is a large schema change. Flagged so the choice is made
deliberately rather than discovered.

### 9.3 Operational state of access

- **The Supabase personal access token was rotated on 2026-10-15.** The previous
  one (`sbp_613557…`) returned 401 and was replaced with a new token named
  `cues-tca-cloud`. Revoking the dead one in the dashboard is outstanding
  housekeeping for Χάρης — the Management API exposes no endpoint for personal
  access tokens, so it cannot be scripted.
- **The token is now also a persistent Windows user environment variable.** It
  previously lived only in `frontend/.env.local`, which neither `npx supabase`
  nor the MCP server reads — the misunderstanding that cost session 19 an entire
  sitting. `npx supabase projects list` now works with no extraction step. The
  MCP server picks it up **after Claude Code is restarted**.
- **Direct Postgres connections no longer work from the operator's machine.**
  Port 5432 on `db.<ref>.supabase.co` is unreachable and `supabase migration
  list --linked` times out. This worked on 2026-09-16, when `db push` applied
  `0029` from this same machine. Everything over the Management API — including
  Edge Function deploys and SQL via `/database/query` — is unaffected.
  **Consequence: `supabase db push` will fail, so the next schema change needs
  this resolved first.** Not investigated; the likely cause is Supabase moving
  direct connections to IPv6, with IPv4 served by the pooler, which would make
  it a connection-string change.

### 9.4 Deploy of 2026-10-16 — new carousel template and nine sources

Χάρης chose to ship both: the Tecnoalimenti carousel template (`6ea76a6`) and
the nine LinkedIn sources Tecnoalimenti asked for (`0030`, `7ac7663`).

**Migration `0030`.** `db push` is unavailable (§9.3), so it went over the
Management API (`/database/query`). Order followed:

1. Dry run against production inside a `do` block that ran the whole file and
   then raised on purpose, so it rolled back: 14 sources would exist, 9 new,
   all `linkedin`, enabled, lookback 30, table comment set. Count afterwards
   was still 5.
2. Real apply in one `begin … commit`: the migration **and** a hand-written
   row in `supabase_migrations.schema_migrations` (`version '0030'`,
   `name 'tca_additional_sources'`, two statements), so the migration history
   does not lie. Whoever restores direct connections should confirm
   `supabase migration list --linked` shows `0030` as applied remotely.

**Frontend.** `npm run build` clean; push `d1f84a1..7ac7663`; Netlify served
`index-CwguJip2.js` within a minute — the same hash as the local build.

**Verified live, signed in as `hzafeiris@f-in.eu` in a headless Chrome against
cues-tca.netlify.app:** the Sources screen lists the new pages; Review shows
"10 slides, 1080×1350"; Download produced `slide-01…10.png`, each 1080×1350,
logos and "Powered by Future Intelligence" intact; zero console errors.
**CHK-03's "1080×1080" is now 1080×1350** for the Designed template (the AI
variant is still square — open decision).

**Retrieval proven, not just registration.** `Collect` was run once per new
source (deliberately, at real provider cost; attributed to `hzafeiris@f-in.eu`
in `ingest_runs`). Every one completed with no failures:

| Source | Provider requests | Fetched | Inserted (in 30-day window) |
| --- | --- | --- | --- |
| CREA | 4 | 200 | 137 |
| EFSA | 2 | 100 | 47 |
| EIT Food | 2 | 100 | 17 |
| EFFoST | 2 | 99 | 15 |
| GS1 Italy | 2 | 100 | 15 |
| Unione Italiana Food | 2 | 88 | 13 |
| Foodvalley | 2 | 100 | 11 |
| Federalimentare | 2 | 100 | 9 |
| FoodDrinkEurope | 2 | 81 | 6 |
| **Total** | **20** | | **270** |

Corpus is now **543 raw posts, 272 scored**. The 271 unscored posts are queued
but **not scored** — scoring is manual and costs OpenAI calls, ten per click
(DOC-03), so the Rating screen needs roughly 28 clicks to catch up. That was
left for the operator to decide. CREA alone is half the new volume.

**Side effect worth knowing.** The new template's text column is narrower
(x 160–838) than the old design, so long slide bodies are cut with "…" more
often — seen on the cover slide of a live carousel. The ellipsis is deliberate
and predates the template (it tells the editor to shorten); it is not a bug,
but the guide should mention it when it is next revised.

**Second version of the artwork, same day.** Χάρης replaced the background with
a version that adds the FINT logo under "Powered by Future Intelligence"
(same 1122×1402 size, same filename `frontend/src/assets/carousel-template-tca.png`).
`TEMPLATE_SAFE` did **not** need to change, and this was checked rather than
assumed: no pixel inside the safe area differs between the two versions beyond
re-encoding noise (≤ 8/255), the logo sits at y ≈ 1110–1190 (below the safe
bottom at 989), and both versions show the same cream profile inside the box.
Then two live carousels (10 and 3 slides, English and Italian) were rendered
from a local build against production data and compared pixel by pixel with
the text-free artwork: outside the safe area every slide is identical to it,
except **one anti-aliased pixel at x = 159** (one column left of the box, faint
— 12/255 — on plain cream) on two slides. The same pixel appears with the
first artwork on production, so it predates this change: it is a glyph's left
edge overhanging its origin, harmless, and left alone.


### 9.5 "Rating is not working" — report of 2026-10-29, migration `0031`

Gabriele Rivoltella wrote that Rating did not seem to work and that this blocked
the following steps. **Nothing was failing.** Read from production on 2026-10-30:
no job under a closed request, 0 dead letters, 0 failures, the active request's
hash matching the live configuration, OpenAI answering (last results 2026-10-23).

**The cause was queue order.** On 2026-10-02 at 08:06 a batch of 181 posts entered
the scoring queue, almost all of them already scored and published as far back as
June 2025. Only "Re-score all" (`enqueue_reevaluation`) queues a post that already
has a score; there is no audit trail of who pressed it. `pgmq.read` is strictly
`order by msg_id`, so every "Score now" since then served that batch:

| | |
| --- | --- |
| Results written since 2026-10-16 | 100 (90 by the partner on 19 and 23 October, 10 by the operator) |
| Of those, on posts that already had a score | **99** |
| Scored posts | 272 → 273 |
| Still ahead of every new post | 81, so 8 clicks reached no new post at all |
| Never scored | 317 of 590 |
| Published in the last 15 days | 38, **0 scored** |
| Eligible for Topics in the last 30 days | **0** (last clustering run: 2026-10-02) |

Those old posts fall outside Rating's 15-day window, so the screen said "10 scored"
in green and did not change. This also corrects §9.1's reading of the partner's
activity: they kept trying until 2026-10-23.

**The fix, `0031_scoring_queue_order.sql`:**

- `read_scoring_jobs` serves never-scored posts before re-scores, newest first
  within each, instead of arrival order. No data is removed: the 81 old jobs sink
  to the back and cost nothing unless someone drains the queue that far.
- `queue_scoring` now cancels the replaced request's jobs on rotation
  (`cancel_scoring_request_siblings`, reason `request_rotated`). `close_scoring_request`
  only flips the status, and `score-worker` skips a closed request's job without
  archiving it, so a settings change followed by "Queue unscored" while jobs were
  pending would have left the same ten dead jobs at the head of the queue. This had
  **not** happened in production; with 398 jobs pending it was one click away.

**Rating screen (`Posts.tsx`):** a run that scored nothing is red, not green; a
persistent note says when posts just scored fall outside the window; "Re-score all"
asks first, naming the cost; and "Queue unscored" no longer claims that every post
has a score when the posts are merely already in line, which is what it would have
said on production at the time of writing, with 317 posts unscored.

**Tests.** Two new steps in `score-worker/__tests__/handler_test.ts`, each seen
failing for its own reason before the fix: the order test read the three posts
exactly backwards, and the rotation test found 139 stranded jobs. Suite: 34 steps
green from a clean `supabase db reset`. Three existing steps assumed arrival order
in their setup and were reordered, keeping every assertion. Rating was driven in a
browser against the local stack with `score-worker` stubbed; the real run is below.

**Dry run on production**, in one `do` block that raised on purpose: the next ten
posts were all never-scored, published 2026-10-16 to 2026-10-19; the rotation
scenario cancelled 398 jobs, requeued 317, left 0 stranded, and the first read after
it was under the active request. State before and after was identical.

**`0031` was applied to production on 2026-10-30** and verified: the new order is
live, the rotation fix is live, the version is in `schema_migrations`, `anon` can run
none of the changed functions, and `read_scoring_jobs` stays `service_role` only. The
first attempt was refused by the agent's permission layer as a production deploy and
went through once the operator instructed it directly.

**Live test on production, 2026-11-01**, signed in once as `hzafeiris@f-in.eu` on the
operator's instruction, then signed out:

| | |
| --- | --- |
| Collect all enabled | **14 of 14 sources**, about 4 minutes, 160 new posts, 590 → 750, including the five missed on 2026-10-19 |
| Score now, one click | 21 seconds, 10 scored, **all 10 never scored before**, published 2026-10-30 to 2026-11-01 |
| The screen | Rating went from "0 of 0" to "10 of 10" in the 15-day window, and the queue from 558 to 548 |
| Failures | 0 dead letters, 0 stuck runs, 0 source locks held. The run left `running` on 2026-10-19 was reaped by this Collect |
| Cost | 10 OpenAI scoring calls and 32 provider requests, attributed to the operator |

Anonymise, clustering and generation were not re-run: their code did not change, and
that spend is the partner's to choose.

**For the editor now, as of 2026-11-01:** 138 posts of the last 15 days are unscored
(14 clicks), 306 of the last 30 (31 clicks), and 467 in all (47 clicks). Each post is
one OpenAI call, and all of them do not need doing. Topics then
needs "Anonymise now" and "Run clustering", and only posts at or above the threshold
of 50 continue.

**Also fixed on 2026-10-30:**

- **"Collect all enabled" now sends one request per source, in turn** (`Sources.tsx`).
  As one request it stopped after about 145 seconds, twice, on 2026-10-19: it reached
  10 sources and then 7 of 14, so GS1 Italy, MASAF, STAR, Tecnoalimenti and Unione
  Italiana Food were not collected. `EXECUTION_BUDGET_MS` (240s) and its comment
  ("roughly 400s") assume a limit this project does not get, so that guard never
  fired; it is unchanged because the browser path no longer depends on it. The longest
  single source on record took about 50 seconds. The button shows progress, a failed
  source does not stop the rest, the ones missed stay listed on screen, and a provider
  auth failure stops the loop as `ingest` itself does. Proven live, see above.
- **Migration `0032`: "Queue unscored" retries posts that failed.** A dead-lettered job
  blocked its post for good, because the backfill skips any post with a job under the
  request, so the screen could say every post had a score when one had none. The
  backfill now revives dead-lettered jobs of posts still without a score. Test seen
  failing first; suite 35 steps green. Production dry run: nothing queued with no
  failures, one job back to `pending` with one failure, state unchanged. **Applied to
  production on 2026-11-01** and verified: the function body is live, the version is in
  `schema_migrations`, and only `service_role` can run the backfill.

**Known and left open:**

- **One source ran twice in the live test.** EFFoST has two runs 10 seconds apart with
  identical `requested_source_ids`, where every other gap is 1 second, and the client
  waited through both. The code calls once per source and neither client library
  retries, so the request was most likely re-sent below the application after its
  response was lost; the function logs were not reachable to confirm it. It is harmless:
  the second run inserted 0 posts and cost 2 provider requests. The only visible effect
  is the toast, which counted the second run and said 151 new posts instead of 160.
- **The access token rotated on 2026-10-15 stopped working** and was replaced on
  2026-10-30. It lives in the Windows user variable and `frontend/.env.local`; both
  `.mcp.json` files only reference the variable. The replacement passed through a chat
  transcript, so it should be replaced again.

### 9.6 "Users lose track of their posts" — call of 2026-11-06, branch `ui-post-journey`

**What Tecnoalimenti said** (relayed by the operator on 2026-11-17; the call transcript
was lost and may come back): with hundreds of posts, a user cannot follow which posts get
rated and which end up in the carousel; posts need a visible date and date ordering, so it
is clear what a Collect just brought; Review is confusing (what each item is, how the list
is ordered). The operator added: separate what was used further on from what was not.

**What production showed (read-only, 2026-11-17):** 750 collected → 313 scored → 110
anonymised; only 23 distinct posts were ever in a carousel. Rating had no date column and
hid unscored posts; Topics listed 260 posts with no period filter; Review showed 60 rows
for 30 carousels (post and carousel apart), no dates, versions of the same grouping
unrelated. Each screen had its own window (15 days, 30 days, all). Since 2026-11-01 nobody
collected, so Rating's 15-day window is empty today. Activity after the 2026-11-01 test:
the partner generated 3 versions on 2026-11-02 and changed `voice_style` (added "Scrivi in
italiano e basta"), the operator and the partner scored 30 posts and generated 4 versions
during and after the call on 2026-11-06; nothing since. All 7 versions came from the
2026-10-02 grouping.

**Two backend faults found on the way:**

- **Anonymise had the queue-order fault 0031 fixed for scoring.** `read_anonymize_jobs` was
  a plain `pgmq.read`: 145 pending, first post newer than 2026-10-02 at position 97, five
  per click. `0033_anonymise_queue_order.sql` serves never-anonymised posts first, newest
  first, re-anonymisations after. Proven locally in a rolled-back transaction on a copy of
  production's data, with the queue rebuilt in production's enqueue order: the next five
  went from posts of 2025-11 … 2026-06 to posts of 2026-10-30/31; all 21 new posts now sit
  in the first 21 places; lease, `read_ct` and grants unchanged. New Deno step in
  `anonymize-worker/__tests__/handler_test.ts`, seen failing without 0033 (it read the three
  posts exactly in arrival order, the reverse of the expected one), green with it: 35 steps;
  `cluster` (20), `generate` (10) and `_admin_rpcs` (17) suites also green from a clean
  `supabase db reset`. **Not applied to production;** the production dry run is still to do.
- **"Redo all" had reset almost every anonymisation.** `requeue_anonymisation` (0021) keeps
  the `anonymized_posts_current` row and nulls `current_result_id`, and clustering only takes
  rows where it is set. On production on 2026-11-17, **105 of 110 rows were nulled**, so only
  5 posts were really anonymised, and 100 of the 145 pending jobs were re-anonymisations
  (45 first ones). Nothing records who pressed it or when; row timestamps cluster on
  2026-09-28, 2026-10-02 and 2026-11-02 (when only the partner was active), which is
  suggestive, not proof. Consequences taken: 0033 tells a re-anonymisation by the row's
  existence, not by `current_result_id`; the new screens count a post as anonymised only
  when `current_result_id` is set (the classic Topics list counts every row, so it showed
  110); and the new Topics puts Redo all under Advanced behind a dialog naming the count and
  the cost.
- **The generator ignored the language in the brief.** `generate/prompt.ts` said "Write in
  English." unconditionally; the partner's brief says Italian, and 4 of 7 versions came out
  in English. Both prompts now share `LANGUAGE_RULE` (the brief decides, English is only
  the default); versions bumped to `generate_v5` / `publication_v3`. `deno check` clean.
  **Not deployed**; its effect can only be seen on a real (paid) generation.

**The new layout (frontend only, no schema change).** The operator asked that the old
version be kept so it can come back. Three ways back, smallest first: "switch to the classic
screens" at the bottom of every page (per browser); `NEW_LAYOUT = false` in
`frontend/src/lib/features.ts` and a deploy (everyone gets the classic screens, the switch
disappears — tried locally both ways); the tag `pre-ui-post-journey` for the code before
any of this. The classic screens are unchanged apart from two `export`s in `Review.tsx` and
the optional switch link in `Layout.tsx`.

- `lib/journey.ts` places every post at the furthest stage it reached (not scored, below
  threshold, waiting for anonymisation, ready, did not fit a topic, in a topic, in a
  carousel) with one sentence saying why, from tables editors can already read.
- A step strip above every screen except Settings: one shared **working period** (default
  last 15 days), the count at each step, the last Collect (time, who, new posts), and the
  one **next step** with a link.
- **Rating:** every post of the period, scored or not; grouped by day; Newest/Highest-score
  sort; NEW for what the last Collect brought; tabs Going forward / Stopped here / Not
  scored yet / All; a "just scored" note after Score now. The per-theme bars and the
  "1 of 6 themes" warning of the classic table stay on every row (operator's request).
- **Topics:** the period's selected posts not in a topic yet, with the reason; the
  grouping as topic cards with dated posts and how many carousel versions used each; a
  warning when the grouping shown does not cover the working period; Run clustering uses
  the working period.
- **Review & Approve:** one line per carousel (post and carousel together) with date,
  author and post count; tabs To approve / Approved / Rejected / All; grouped by the period
  covered, older versions folded. The editing/approval panel is the classic
  `GeneratedDetail`, unchanged, now exported.
- **A post's journey panel** opens from any post anywhere: each step, its date, and where
  the post stopped.

Verified against a local copy of production's data (read with `read_only`, loaded into the
local Docker database only) as a local editor account: `npm run build` and `oxlint`
clean, no console errors, numbers match production (Review 23 to approve / 7 approved / 30;
last Collect 1 Nov 22:33, 160 new posts). The first build glued the stuck 2026-10-19 run
to the 2026-11-01 Collect, because that run's `finished_at` is 2026-11-01; sessions are now
measured start to start.

**Put into production on 2026-11-17, on the operator's instruction ("Κάντα όλα εσύ"):**

| Step | How it was checked |
| --- | --- |
| `0033` dry run | One `do` block on production that applied it, measured and raised. Next five claims: 2025-09-10, 2026-04-13, 2026-07-02, 2026-09-18, 2026-07-03 with 0014; 2026-10-31, -31, -30, -30, -30 with 0033; last post since 2026-10-02 at position 21; grants unchanged. Queue, job states, tokens and archive identical before and after. |
| `0033` applied | Migration and its `schema_migrations` row in one transaction. Function body is 0033's, version `0033` recorded, only `service_role` can run it, queue untouched (145 pending, 0 invisible). |
| `generate` deployed | Version 7 → 8, active, `verify_jwt` unchanged. Version 7 was commit `747bd1e` (deployed 10 s after it); the only change to `generate` or `_shared` since is the language rule. Its effect is not yet seen: that needs a real, paid generation. |
| Frontend | `ui-post-journey` fast-forwarded into `phase6-frontend-binding` and pushed (`9cbc3f8..0d926e0`); tag `pre-ui-post-journey` pushed too. Netlify serves `index-D2TF_EQf.js`, the same hash as the local `npm run build`. |
| Collect | Signed in once as `hzafeiris@f-in.eu`, pressed Collect all enabled, signed out. 14 of 14 sources, 15:37–15:40 Athens, 186 new posts (750 → 936), 30 provider requests, no source run twice, no AI call (scoring and anonymise result counts unchanged). The new Rating showed it at once: "Last Collect: 17 Nov, 15:37 · 186 new posts", 186 in the 15-day period, next step Score now. |

### 9.7 Follow-ups from the call's minutes — branch `ui-call-followups`

The transcript and Gabriele's LLM-written minutes turned up on 2026-11-18
(`CUES TCA.docx`, `TCA-FINT minute 6-11-2026.docx`, one level above the repo). They match
§9.6, and add: a dedicated output-language control, promised by Haris in the call; better
Italian (a larger model was discussed); scoring without a click per ten posts; a time filter
as short as three days; finding a new carousel in Review; carousel font 14 → 18 and logos on
top, **deferred** until Kiki's visual guidelines; IT/EN scoring consistency; an outside
usability tester; calls every two weeks, next Friday 2026-11-20 on Teams. The minutes say
Legacy holds earlier carousel versions; it holds the 15 pre-cloud assets, and earlier
versions are the superseded drafts.

**The "button that disappeared" in the call,** reconstructed from production: Anonymise now
had just processed 5 old posts (queue order, fixed by 0033) and Redo all had reset almost
every anonymisation, so Run clustering found nothing eligible; the classic Topics then says
"Clustering complete: 0 cluster(s)" in green and sets the selected run to null
(`Clusters.tsx` `runClustering`), which hides "Create the carousel". The new Topics reports
"nothing to group" as an error and keeps the selection.

**IT/EN scoring, read-only 2026-11-18:** English posts average 24 (28% selected), Italian 65
(76%), but European Commission alone is 141 English posts averaging 15. English food sources
score as high as Italian ones (EFSA 71, EFFoST 80, Foodvalley 76; Tecnoalimenti 76 EN vs 72
IT). No sign of a language bias; the source mix explains it.

**Built and tested locally, then put live on 2026-11-19** (see the rollout below):

- **`0034_output_language.sql`:** `configurations.output_language` (`en`/`it`, NULL = the
  brief decides). Not in `scoring_config_snapshot`, so no scoring rotation. Settings has an
  "Output language" select above the brief (classic and new layouts share Settings).
  `generate` reads it (`languageRule`; versions `generate_v6` / `publication_v4`) and asks
  for natural Italian written by a native editor, not a translation. Three new prompt tests;
  `generate` 26, `anonymize-worker` 35, `cluster` 20 green from a clean reset.
  `database.types.ts` was edited by hand for the one column: a regenerated file also carried
  unrelated drift and dropped `__InternalSupabase`.
- **Rating:** "Score all N in this period" calls `score-worker` ten at a time until the
  period has no unscored post, with a confirmation naming the count and the time, progress,
  and Stop; it stops on its own when a call scores nothing of the period (the queue serving
  other posts), on an error, or when the screen is left. Checked in the browser with the
  function mocked: 106 posts in 11 calls; a queue serving other posts stopped after one
  call. "Score 10" stays; Queue unscored and Re-score all moved under Advanced with plain
  explanations; "Last 3 days" added to the working period.
- **Topics → Review:** after Create, "Open it in Review" goes to that draft; Review selects
  it, switches to its status tab, unfolds its group, scrolls to it; carousels made in the
  last 24 hours are marked NEW. Checked with an older, folded version.
- **Review:** the Legacy tab is back in the new layout, labelled "Legacy (old system)", with
  a line saying earlier carousel versions are not there.

**Order matters when this goes live:** `0034` first — both the new `generate` (it selects
`output_language`) and the new Settings (it writes it) fail without the column.

**Rollout, 2026-11-19, authorised by the operator for these three actions:**

1. `0034` — dry run in one DO block that raised (rolled back): 1 configuration row, `fr`
   rejected, `it` and NULL accepted, scoring hash unchanged, `authenticated` holds UPDATE on
   the column, comment set. Re-read afterwards: no column, so nothing was left behind. Then
   applied in one transaction with its `schema_migrations` row (`0034`, `output_language`).
   Re-read: column present, scoring hash still `45cb07d9…`.
2. `generate` deployed as **v9**; the deployed body carries `generate_v6` and
   `publication_v4` and no `generate_v5`.
3. `phase6-frontend-binding` fast-forwarded to `a885eb6` and pushed. Netlify serves
   `index-BvReRa9l.js`, byte-identical to the local `npm run build`.

`output_language` is still NULL in production, so generation behaves as before (the brief
decides, English by default) until someone picks a language in Settings.

**Legacy hidden, same day, at the operator's request.** Once it was explained that Legacy is
the 15 pre-cloud texts (9 of them the old tool's simulated fallback) and never receives
anything new, the operator asked not to show it. `SHOW_LEGACY = false` in
`lib/features.ts` hides the Legacy tabs of Review (both layouts) and Export; the rows stay in
`editorial_assets`, and `true` plus a deploy brings the tabs back.

**Next, for the editor:** 704 posts wait to be scored (186 of them this fortnight, newest
first, ten per click), then Anonymise now (new posts first since 0033) and Run clustering
over the working period. The 100 re-anonymisations left by Redo all are now served last and
matter only for groupings of older periods. Phase 3 of the plan — one "Find topics" action
that anonymises and groups only the working period's posts — is not started.

### 9.8 Where things stand at the end of 2026-11-19 — start the next session here

**Production, read-only at 21:17 UTC:** 936 posts, newest published 2026-11-17; last Collect
2026-11-17 13:40; 613 posts never scored (128 of them published in the last 15 days), 694
scoring jobs waiting; the last score was written 2026-11-17 14:15, the last anonymisation
2026-11-06, the last generation 2026-11-06 (52 in all); only 5 posts currently anonymised
(Redo all, §9.6). Nobody has used the tool since 2026-11-17, so the partner has not yet
tried the new layout. `output_language` is NULL **by the operator's choice** ("είναι όπως
θέλω", 2026-11-19): do not offer to set it again.

**Code:** everything is on `origin/phase6-frontend-binding`, live, nothing unpushed.
`ui-post-journey` and `ui-call-followups` are merged into it and need no further work.
The production helpers (read-only query, dry run/apply, snapshot for a local copy) are in
`scripts/prod/` with a README; use them rather than rewriting them.

**Open items, none started:**

1. **Call with Tecnoalimenti, Friday 2026-11-20 (Teams).** An email to Gabriele was offered
   and not yet asked for: what the new screens are, Score all, "Open it in Review", the
   language select in Settings, the switch back to the classic screens, and that Legacy is
   gone because it was the old system's texts, not earlier carousel versions.
2. **Security, left to the operator since 2026-10-30:** replace the Supabase access token
   (it passed through a chat) and the admin password `123456`. Both need the operator.
3. **Decisions for the operator:** a larger model for Italian generation (cost); carousel
   font 14 → 18 and logos (the minutes defer these until Kiki's visual guidelines); the
   European Commission source, 141 English posts averaging 15, which drags the English
   averages down (its lookback or whether to keep it).
4. **Phase 3 of the layout plan:** one "Find topics" action that anonymises and groups only
   the working period's posts. Not started; needs the operator's go-ahead.
5. **After the partner's first real use:** read what they did (`triggered_by_email`,
   `created_by` on the run tables — not `last_sign_in_at`) and whether Score all, Anonymise
   now and Run clustering got a period to a carousel.

### 9.9 Dates on Rating and Anonymise by period — 2026-11-20, branch `nov20-followups`

**Correction to §9.8:** the handover commit of 2026-11-19 (`25b0366`, docs and
`scripts/prod/`) was never pushed. It travels with the next push of this branch. The live
bundle on 2026-11-20 was `index-D4OLJDd3.js`, byte-identical to a local build of `960f6a8`.
Nobody used the tool between 2026-11-17 16:15 Athens and 2026-11-20.

**Asked for by the operator on 2026-11-20:**

1. **The publication date on every post in Rating** (`a025353`). The day headings left a
   row without its date once the list was scrolled or sorted by score. Every row now opens
   with a calendar leaf: month, day, time of the LinkedIn publication, full date on hover;
   the headings stay. Production's `published_at` carries real times (none of 936 at
   midnight), so the time is meaningful. Frontend only. Checked on the local copy of
   production's data in both sorts.
2. **Anonymise now works on the working period** (`95469b2`). Run clustering only groups
   the posts published in the working period, but Anonymise now drained the whole queue,
   newest first across every date.
   - `0035_anonymise_period.sql`: `read_anonymize_jobs(p_vt, p_qty, p_from, p_to)`, the
     window optional and end-exclusive. Inside it 0033's order holds; jobs outside it stay
     queued. The 0033 function is dropped and recreated (the argument list changes); the
     new parameters default to null, so two-argument callers — the classic Topics, the
     tests, the deployed worker until its own deploy — are unchanged.
   - `anonymize-worker` takes `period_start` / `period_end` (both or neither, valid,
     start before end, 400 otherwise). Backfill still enqueues every eligible post.
   - The new Topics sends `periodBounds(period)` with Anonymise now and names the period
     in its message, or says nothing is left there.

**Verified locally:** 0035 in a rolled-back transaction on the local copy (a 25–31 Oct
window claimed only 28 Oct posts; one function left; only `service_role` may execute; the
local queue's leftover orphan messages are archived first by a plain read, as under
0033). The Topics button in the browser with the worker mocked: Last 7 days was sent as
`2026-11-12T00:00:00Z` → `2026-11-20T00:00:00Z`, message "3 anonymised from 12 Nov – 19
Nov". Then, from a clean `supabase db reset` (the operator's go-ahead, since it wiped the
local copy): `anonymize-worker` 35 tests (15 steps, two new: period validation; only the
period's posts claimed, the old one still pending, a plain drain still reaches it),
`cluster` 20 steps, `generate` 10 steps, `_admin_rpcs` 17 steps, all green. The new period
step was seen failing with the worker's period passing removed ("only the two posts of the
period are claimed": 3, not 2), then green again with it restored. `npm run build`,
`oxlint` and `deno check` clean.

**Production before 0035 (read-only, 2026-11-20):** 135 anonymise messages, all visible,
none orphaned; 135 jobs pending, 5 dead-lettered; migrations through 0034; no selected
post of the last 15 days waits for anonymisation, because those posts are not scored yet —
Score all comes first.

**Rollout order:** `0035`, then `anonymize-worker`, then the frontend. A new worker before
0035 would call a function that does not exist yet; the frontend before the new worker
is harmless (the old worker ignores the period).

**Also asked the same day: who collected is no longer shown** (`0cb9d06`). The step strip
said "Last Collect: 1 Nov, 22:33 by hzafeiris · 160 new posts" with the email on hover; it
now says when and how many. It was the only place that named the collector; who ran a
grouping (Topics) and who made a carousel (Review) are unchanged.

**Rollout, 2026-11-20, on the operator's instruction** ("hide the by … and then upload
it", given as the answer to the request for the three steps below):

1. `0035` dry run on production, one DO block that raised: one `read_anonymize_jobs`
   left, with the new signature; execute for `service_role` only; the last 15 days hold
   0 visible jobs, so a windowed read claimed none; without a window the next five were
   2026-10-29, -29, -29, -28, -28 (0033's order); queue 135 → 135. Re-read afterwards:
   old signature, 135 pending, nothing left behind. Then applied with its
   `schema_migrations` row (`0035`, `anonymise_period`). Re-read: new signature, grants as
   in the dry run, queue unchanged (135 pending, 5 dead-lettered, no orphans).
2. `anonymize-worker` deployed as **v14** (was 13, `verify_jwt` unchanged). The deployed
   body carries the period validation and `p_from`; an unauthenticated call gets 401.
3. Frontend: `phase6-frontend-binding` fast-forwarded to this branch and pushed; the local
   `npm run build` of the pushed commit is `index-OnMTrjiG.js` (docs commits do not change
   it).

Not exercised live: a real Anonymise now with a period, which is a paid call and, for the
last 15 days, would find nothing until those posts are scored.

### 9.10 "The carousel generation process does not seem to work" — 2026-11-25, branch `nov25-gabriele-fixes`

Gabriele's email of 2026-11-25, after testing on 2026-11-24: clustering works "even with a
large number of posts", but (1) anonymisation "is currently limited to batches of five
posts at a time", which slows the workflow, and (2) "Create the carousel" fails with
OpenAI's `400 Invalid body: failed to parse JSON value`.

**What production showed (read-only, 2026-11-25).** On 2026-11-24 g.rivoltella ran
Collect all (13:33–13:36, 89 new posts), anonymised 157 posts in under five minutes
(13:42–13:46, one to two seconds a post, about thirty clicks), ran clustering twice
(13:41, 13:46; the second is run `9dbd1a58`, 9–24 Nov, 15 topics from 63 posts), and
pressed Create the carousel three times (13:56, 13:59, 14:00). All three publication
requests failed in about a second with the same `llm_client_error`.

**Cause.** `generate/prompt.ts` cuts each post to 500 characters with
`text.slice(0, 500)`, which counts UTF-16 code units. An emoji is two of them. When the
cut lands between the two halves, the prompt carries half an emoji; `JSON.stringify`
writes it as an escape like `\ud83c`, and OpenAI refuses the whole body. Three posts in
the 8 largest topics of run `9dbd1a58` have a two-unit character exactly at the cut (in
"Agricoltura di precisione e difesa sostenibile" and twice in "Financing the Transition
to Resilient Farming"). Only one is an emoji (👇, U+1F447, left as `\ud83d`). The other
two are LinkedIn-style bold letters (𝘁 U+1D601 and 𝗼 U+1D5FC, the "Mathematical Sans-Serif
Bold" letters people paste in because LinkedIn has no bold), both left as `\ud835`. A
post written in that bold has a two-unit character at every letter, so a cut inside a
bold passage splits one about half the time. Their texts, run through the old cut, all
leave the lone half; through the new code, none. Earlier carousels were simply lucky. The cluster labeller has the same
cut at 400 characters; no label has failed from it so far (`label_failed` is false
everywhere), but it is the same bug.

**Fix 1 — `7fccd30`.** `_shared/text.ts`: `clipText()` cuts without splitting a pair,
used by `generate`, `cluster`, `discover-brands` and `slide-images`; `requestJson()`
makes every string well-formed before serialising, used by `callOpenAi`,
`callEmbedding` and `callOpenAiImage` as a last line of defence. New tests fail against
the old code; every touched function's suite passes against the local stack (102 tests,
80 steps).

**Fix 2 — `6bd2051`.** Topics' "Anonymise now (5)" becomes "Anonymise all N in this
period", built like Rating's Score all: confirmation with cost and time, ten posts per
call (same period window as 0035), progress bar, "stop after this batch". Frontend only.
Checked locally with the worker mocked (76 posts in 8 calls, Stop, an error, a batch
that fails entirely). Anonymisation still makes one small AI call per post, even with
anonymisation switched off in Settings (Stage 2 entity extraction always runs).

**Settings found changed on 2026-11-20 09:57 UTC** (no record of who; the operator was
working in the app that morning, during the call): `min_relevance_score` 50 → 25, which
is why the step strip says "score 25 or more" and 165 posts went into topics;
`anonymization_enabled` and `anonymize_companies` false; `voice_style` asks for Italian.
Nothing was changed back — these are editorial decisions. `output_language` stays NULL.

**Deployed functions before this work (read 2026-11-25):** `generate` v9, `cluster` v7,
`anonymize-worker` v14, `score-worker` v12, `slide-images` v3, `discover-brands` v7. All
`verify_jwt` false except `discover-brands`.

**Rollout plan (as written on 2026-11-25, before the rollout; all three steps are live
since 2026-11-26, see the record below).**
No migration. The three steps are independent of each other:

1. Deploy `generate` — fixes Create the carousel. Then Gabriele can retry the 9–24 Nov
   grouping as it is; nothing has to be redone.
2. Deploy `cluster` — the same fix for topic names.
3. Push the frontend (`phase6-frontend-binding` fast-forward) — Anonymise all.

`score-worker`, `anonymize-worker`, `slide-images` and `discover-brands` carry the
safety net in the repo but get it only at their next deploy; they send whole texts (or,
for slide images, short slide text), so the risk there is low.

**Rollout, 2026-11-25 → 26, on the operator's explicit go-ahead** for exactly these three
steps in this order, given in the session's first message: deploy `generate`, deploy
`cluster`, fast-forward and push `phase6-frontend-binding`. Conditions: `verify_jwt`
unchanged on both functions; Settings (threshold 25, company anonymisation off, Italian in
`voice_style`) and `output_language` untouched; no sign-in and no button presses on the
site; afterwards read-only checks only.

Checks before the first step, all passed:

- The seven suites touched by `7fccd30`, against the local stack (which held test
  leftovers, not the production copy): `_shared` 5, `generate` 27 (10 steps), `cluster` 1
  (20 steps), `discover-brands` 9, `slide-images` 24, `anonymize-worker` 35 (15 steps),
  `score-worker` 1 (35 steps): 102 tests, 80 steps, 0 failed.
- `npm run build` clean, bundle `index-tYIOpl81.js`; `deno check` of `generate/index.ts`
  and `cluster/index.ts` clean.
- `origin/phase6-frontend-binding` still at `f612b2b`, an ancestor of `3223dca`; checked
  again right before the push.
- Production before: `generate` v9, `cluster` v7, both `verify_jwt` false (also what
  `supabase/config.toml` says); live bundle `index-OnMTrjiG.js`.

What went up:

1. `generate` **v10**, 2026-11-25 16:48 UTC, `verify_jwt` false, ACTIVE. The deployed body
   carries `clipText` and `requestJson`. The two `slice(0, 500)` still in it clip OpenAI's
   *error* text in `_shared/openai.ts` and `_shared/embeddings.ts`, not prompt text.
2. `cluster` **v8**, 2026-11-26 09:32 UTC, `verify_jwt` false, ACTIVE. Body carries
   `clipText` and `requestJson`, no `slice(0, 400)` left. The machine slept from
   2026-11-25 17:19 to 2026-11-26 09:30 UTC in the middle of this deploy (Windows
   Power-Troubleshooter event); the CLI picked it up on wake and finished normally. One
   deploy, no second copy started.
3. `phase6-frontend-binding` fast-forwarded `f612b2b..3223dca` and pushed. Netlify served
   `index-tYIOpl81.js` about two minutes later, byte-identical to the local build, with the
   "Anonymise all … in this period" text in it.

The other five functions are unchanged (`anonymize-worker` v14, `score-worker` v12,
`slide-images` v3, `discover-brands` v7, `ingest` v10).

**Not exercised live:** no carousel, clustering or anonymisation was run; that is
Gabriele's retry of the 9–24 Nov grouping (run `9dbd1a58`). Afterwards, read
`publication_requests` for that run: a request after 2026-11-26 09:30 UTC that ends
without `llm_client_error` closes Fix 1.

This record is committed on `nov25-gabriele-fixes` only; `phase6-frontend-binding` is one
docs commit behind it, and that commit goes up with the next push.

**Confirmed in use:** both carousel requests since the rollout (2026-11-27, 2026-12-10, by
Gabriele) completed with no error.

### 9.11 Gabriele's requests of 2026-12-15 — branch `dec16-carousel-backgrounds`

Gabriele's email of 2026-12-15 asks FINT for four things, with feasibility and a timeline:
(1) add the sources in his Excel of 2026-12-01; (2) theme changes "do not appear to affect
the rating"; (3) the new CUES backgrounds; (4) a carousel from one topic or a chosen few,
not from all of them. The consortium's emails (Yijing, Bozhidar, Shaya, Leonie) are about
source attribution and human review; they are addressed to Tecnoalimenti.

**What production showed (read-only, 2026-12-16):**

- (2) is real. The only production scoring request is `72406b33` (2026-09-03): the six
  September themes, threshold 50. All 380 scores from 2026-11-24 to 2026-12-14 used it.
  The new Rating's Score all only drains the queue (`score-worker`); only `queue_scoring`
  (0031) switches to the current settings, and in the new layout it is reachable only
  through Advanced → "Queue unscored" / "Re-score all…", with no warning anywhere. The
  Settings themes are now `["soil","regenerative"]` (changed 2026-12-14 12:17 UTC).
  Not built yet.
- (4): Topics sends every eligible cluster and `generate` keeps the 8 largest; both
  carousels since 2026-11-26 had 8 themes. The backend already accepts any subset of
  `cluster_ids`, but a publication of one theme would be 3 slides. Not built yet.
- (1): 14 sources, the last added 2026-10-16. The Excel has not reached FINT's folder.

**Built first, on the operator's instruction ("start, do this first"): (3) the backgrounds.**

- The operator asked to keep the old Tecnoalimenti template as well, as a second choice
  *inside* "Designed template", shown as pictures without names. Review's "Background"
  radio keeps its two options; under "Designed template" two thumbnails pick the design,
  the new one selected by default (`DEFAULT_DESIGN = 'cues'`).
- `slides.ts`: designed templates are now data (`TemplateSpec`: canvas, a safe box for
  the opening slide and one for the rest, how the artwork is laid down). `TCA_TEMPLATE`
  is the old layout unchanged (1080×1350, `TEMPLATE_SAFE`, stretched). `CUES_TEMPLATE` is
  1080², cover box `{240, 285, 760×665}`, other slides `{240, 180, 760×820}`, artwork
  scaled to the width and anchored at the bottom, so the cover asset's 4 extra pixels
  (1080×1084) come off the top and the EU funding footer is never cropped. Boxes measured
  on the assets (dark or coloured pixels = artwork; the faint fruit drawings, darkest
  238/255, are not). `CUES_THEME` sampled from the logo.
- `slideExport.ts`: `TEMPLATE_DESIGNS`; slide 1 gets the cover, the others the second
  background. Assets: `carousel-template-cues-cover.png`, `carousel-template-cues-slide.png`
  (originals in `CUES/CUES backgrounds from Gabriele 2026-12-10/`).

**Verified locally:** `npm run build` and `oxlint` clean. The 12 latest production
carousels (read-only copy of their text), drawn on both designs with the shipped renderer
compiled standalone: 100 slides, every text pixel inside its safe box except one cover
where a bold "j" starting a line overhangs the box by 4 px (still 37 px clear of the
artwork). Looked at full size: the cover title sits between the logo and the funding
footer; the densest slide (629 characters) drops to the 21 px floor, as it already does on
the old template. Review in the browser against the local stack (a local-only user and one
local publication row with the 2026-12-10 text, both removed afterwards): the thumbnails
show, switching redraws all slides at 1080×1350 and back at 1080².

**Live 2026-12-16** on the operator's go-ahead ("ανέβασε το"): `phase6-frontend-binding`
fast-forwarded `3223dca..37f34cb` and pushed (this carried 9.10's rollout record too).
Netlify served `index-CQYRWYgR.js` at 17:24 Athens, byte-identical to the local build; both
new background assets answer 200. Read-only checks only; no sign-in.

**Step 1 of the plan agreed on 2026-12-17: themes drive scoring, and every score shows its
criteria. Built on branch `dec17-scoring-criteria` (off `abb851c`). NOT live.**

The operator asked, after a read-only review of the whole request (sources Excel found in
`Downloads/CUES sources and planning TCA intervention.xlsx`: 76 pages, 73 new), to fix (2)
first, with a UI that shows which criteria a score was made with, a name made of the themes
themselves (no "set 1"), the same score back when the same themes return (no re-scoring),
free-text descriptions under each theme, and clear guidance on what can be compared and
which period is in force.

- Migration `0036_scoring_criteria.sql`:
  - `scoring_themes.description` (≤ 2000 chars), in the theme snapshot only when set, so a
    theme without one hashes and renders as before.
  - **Criteria fingerprint:** `scoring_editorial_key()` = themes (label + description;
    order, case and spacing ignored) + editorial domain, stored per score as the generated
    column `scoring_results.editorial_key`. Two scores are comparable when that key, the
    model snapshot and the prompt version all match. The pass mark is not part of it.
  - `sync_scoring_criteria()` rotates the production request as soon as Settings differ,
    and promotes, at no cost, any stored score already made with the current criteria.
    `queue_scoring` now calls it. Settings call it on every save.
  - `rescore_scoring_period(from, to)` queues only the posts of the period on earlier
    criteria.
  - `read_scoring_jobs` takes an optional window, as `read_anonymize_jobs` did in 0035.
  - Read side: `current_scoring_criteria`, `scoring_status_for_period`,
    `post_scoring_history`, `scoring_criteria_history`, `preview_scoring_criteria`,
    `restore_scoring_criteria` ("Use these again"), and the `scoring_criteria_names` table
    with `set_scoring_criteria_name` for optional names.
- `score-worker`:
  - renders a description as an indented "What counts for this theme:" line under its
    theme (byte-identical without one, tested);
  - substitutes placeholders in one pass;
  - accepts `period_start` / `period_end`.
  Deploy needed.
- Frontend:
  - **Rating:** a criteria strip (themes, domain, pass mark, "in use since", and a
    three-colour bar for current / earlier / not scored, which doubles as a filter); a
    "Re-score N with the current criteria" action; a warning when a score ranking mixes
    criteria; an "earlier criteria" badge with dimmed numbers per row. "Score all" first
    syncs and queues, then claims only the period.
  - **Post panel:** a scoring history, "55 with different themes (14 Dec) → 85 with the
    current criteria".
  - **Settings:** a description field under each theme; an "unsaved: new criteria" notice;
    a confirmation on save with counts (posts that become "earlier", posts that get a score
    back) and an optional name; a "Scoring criteria history" card with "Use these again"
    and Rename.

**Verified locally:**
- 38 rolled-back scenarios on a fresh read-only copy of production (1193 posts, 951
  scores). Among them: returning to the September themes gives all 703 posts their score
  back with no job created; a pass-mark-only change rotates the request but keeps every
  score current; a second re-score press creates no duplicates; a non-editor is refused.
- `db reset` applies 0001–0036 cleanly. Deno suites all pass: score-worker 15 (52 steps),
  anonymize-worker 35, cluster 20 steps, generate 27, ingest 81, `_admin_rpcs`, new pure
  tests 7 (the prompt test was shown to fail when the renderer is broken).
- `npm run build` and `oxlint` clean.
- The screens were checked in the browser on the copy (30 simulated scores, local only).
  Screenshots are in `CUES/Screenshots scoring criteria 2026-12-17 (local copy, not live)/`.

**On rollout day, expect this:**
- Settings say "soil, regenerative" (Gabriele, 2026-12-14). So from the first Score, all
  703 existing scores show as "earlier criteria", and posts unrelated to soil will score low.
- 571 jobs queued under the September request are cancelled by the first sync (dead-letter,
  `request_rotated`, as `queue_scoring` always did). The unscored ones are queued again
  under the new criteria.
- The operator decided to email Gabriele only when all the planned steps are done.

Rollout order when approved: 0036 (dry run, then apply) → deploy `score-worker` → push the
frontend. The old worker keeps working after 0036 (window parameters default to null).

**Preview mode, same day (operator: "a version only I see, each change framed in its own
colour with its date and an explanation on hover; I approve before the other sees it",
then "use the existing infrastructure", then "it's fine if I can change the database, I do
these things anyway").** Also on `dec17-scoring-criteria`, NOT live.

- Migration `0037_preview_mode.sql` adds `editors.preview` (default false). It is display
  only and no policy lets an editor set it. An admin sets it in SQL for the operator's
  account.
- `frontend/src/lib/changes.ts` is the registry of unreleased changes: step, title, date,
  colour, and a Greek explanation per piece. Step 1 is `scoring-criteria`, violet,
  `released: false`.
- `useChange(id)` is true only when the change is released, or when this account previews
  and its switch is on.
- `ChangeMark` frames a piece with a dashed outline, a "Βήμα N · date" label and the hover
  explanation. `ChangesPanel` (bottom right, previewers only) holds the switch (off = see
  exactly what everyone else sees), the list of changes with "Δείξε" links, and "what
  changes without showing".
- Every step-1 path is gated: Rating, the post panel and Settings behave exactly as before
  for everyone else.
  - The old Settings save sends no description key.
  - `0036`'s `set_scoring_themes` now keeps a theme's description when the key is absent, so
    a save from the old screen cannot wipe what was written in preview. Tested in the
    browser and in two new scenarios.
- `useAuth` and Settings read with `select('*')`, so a column that does not exist yet
  cannot lock everyone out if the frontend ever went up before its migration.
- `scripts/prod/make_local_load_sql.js` now loads only the columns present in the export,
  so local-only columns keep their defaults.

**Verified locally:**
- 40 scenarios on the copy.
- Deno suites pass on a clean `db reset` (0001–0037): score-worker, `_admin_rpcs`,
  anonymize-worker, cluster, generate, `_shared`.
- Build and oxlint clean.
- Browser, with two local accounts:
  - the previewer sees frames, explanations and the panel, and the switch returns the old
    screens;
  - the non-previewer sees the old screens and no panel;
  - its Settings save kept a description written "in preview".
- Screenshots are in `CUES/Screenshots preview mode 2026-12-17 (local copy, not live)/`.

**Release model from now on:**
1. Each step goes live hidden, with three go-aheads as before: migrations (dry run, then
   apply), functions, site push. The preview flag also has to be set for the operator.
2. The operator reviews it in preview.
3. On "εγκρίνω", flip `released` and push.
4. Later, remove the old code paths.

Release of step 1 also needs the soil/regenerative warning to Gabriele (operator: email
only after all steps).

**Live HIDDEN on 2026-12-21**, on the operator's go-ahead for the four named actions. Before
that, a read-only check showed production unchanged since 2026-12-17: Settings still say
soil/regenerative, the active request is 72406b33, 571 jobs pending, and there has been no
score or Collect since 2026-12-17.

1. **0036 + 0037.**
   - Dry run in one DO block that ends in RAISE. It measured: the scoring hash unchanged;
     the same active request; pending 571 → 571; all 951 scores keyed (3 distinct keys);
     current criteria `applied=false`; the last 30 days 202 posts, all "earlier"; the old
     two-argument `read_scoring_jobs` call works; grants authenticated yes, anon no.
   - The re-check showed nothing left behind.
   - Then applied, with schema_migrations 0036 and 0037 recorded. The re-check showed the
     same request and queue, and both new columns present.
2. **`editors.preview = true` for the operator's account only** (exactly one previewer).
3. **`score-worker` v13** (was v12). `verify_jwt` false as before. The deployed body holds
   the description and period code. OPTIONS 204; a POST without credentials gets 401.
4. **`phase6-frontend-binding` fast-forwarded `abb851c..9c17db3`.** Netlify served
   `index-BGsqopTg.js` about 30 s later, byte-identical to the local build. It holds
   `scoring-criteria` with `released:!1`.

No sign-in.

**Effect:**
- Nobody but the operator sees anything new.
- Gabriele's scoring stays on 72406b33 until someone saves Settings in preview, or presses
  the old Advanced "Queue unscored" / "Re-score all". Those buttons always switched to the
  Settings themes.
- Next: the operator reviews step 1 in preview. Release = `released: true` + push, on his
  "εγκρίνω".

**Added to step 1 on 2026-12-21, live hidden (`bae1e43`, `index-cTyHpHt3.js`).** The
operator, looking at a post's theme bars in preview, asked why they still showed the
September themes and could not tell which posts had soil/regenerative. A read-only check
answered it: all 703 current scores are from one set of criteria (the six September themes,
28/08–14/12). None is from soil/regenerative, and there has been no score since 14/12. Two
stray test scores of 27–28/08 are not in use.

So that the screen says it by itself:
- A line above the theme bars, on each Rating row and in the post panel: "Scored <day> with
  the current themes" (green), or "Scored <day> with earlier themes (now: <Settings
  themes>)" (amber). It is the `ScoredWithLine` component.
- The new `ChangeItem.added` gives a piece added after its change its own date. The date
  shows on the frame label, the hover and the panel ("νέο · 21 Δεκ").
- The row's score number is now a block, so "earlier criteria" always sits under it.

Checks:
- Tested on a fresh local load of the 17/12 copy, with 30 locally simulated soil/regenerative
  scores: 50 lines, 30 green and 20 amber.
- With preview off: no line, no frame, no badge.
- `npm run build` and oxlint clean.
- The live bundle is byte-identical to the local build and still has `released:!1`.

**Moved under the bars, same day (`f15ff1f`, `index-Cmf-QAr_.js`, live hidden).** The
operator asked for the line below the theme bars, not above them. The change applies to the
Rating rows and the post panel. Checked locally, then pushed on his «ναι». The live bundle is
byte-identical and still has `released:!1`.

He also asked whether scoring now replaces the bars with soil/regenerative. The answer:
- **"Re-score N with the current criteria"** re-scores the period's posts that have old
  scores. Their bars become soil and regenerative.
- **Score 10 / Score all** score only posts with no score.
- **Old scores stay in each post's history.** They come back free if Settings return to the
  six themes.
- **The first scoring from preview switches the active request for everyone,** Gabriele's
  old Score all included.
- **It may be wise to confirm first that soil/regenerative was not a test by Gabriele.**

**The operator's own test, 2026-12-21 11:50 UTC.** He re-scored 2 posts from preview.
Read-only checks afterwards:
- **The rotation happened.** The active production request is now `8a7b4cda`
  (soil/regenerative); `72406b33` is closed.
- **571 old-queue jobs went to dead letter** as `request_rotated`. 490 of them were posts never
  scored, all older than 30 days.
- **The two posts, both from 14/12:** "L'acquacoltura… Intelligenza Artificiale" went 93 → 20;
  "In 2025, 5.9 billion parcels…" went 78 → 0. Neither is in a topic or a carousel.
- **The old scores are kept** (953 results in all) and come back free with "Use these again".

**Only posts scored with the current criteria go on — migration `0038`, live hidden
2026-12-21.** The operator then asked:
- Is the flow "change criteria → re-score → carousel" clear?
- Does anything stop posts scored with different criteria ending up in one carousel?

Nothing did. Only Rating knew about criteria. Topics also read a stale score:
`anonymized_posts_current.overall_relevance` is a copy made at anonymisation (0014), and
`set_current_scoring_result` (0005) never updates it. No post was affected yet (0 stale
copies).

He asked for it to be "as simple as possible, but solve all of it". The rule, for the new
screens only (preview, part of step 1): a post goes on to anonymising, grouping and the
carousel only when its score in use was made with the current criteria (same test as
`scoring_status_for_period`) and passes the threshold. Callers that do not ask keep the old
behaviour exactly.

- **Database (`0038_criteria_gate.sql`):**
  - `scoring_current_fingerprint()`;
  - `clustering_runs.scoring_criteria`, back-filled, and set for each new grouping by
    `record_clustering_run_criteria`;
  - `topic_eligible_posts(from, to)`, which reads the score in use and reports how many posts
    were left out;
  - `read_anonymize_jobs(…, p_current_criteria)`. Posts that may not go on stay queued.
- **Functions:**
  - `cluster` v9 takes `criteria: "current"` and returns `totals.left_out_earlier`;
  - `anonymize-worker` v15 takes `current_criteria: true`.
- **Screens (previewers only):**
  - Rating: a "Needs re-scoring" tab, and a Next bar that points to it.
  - Post panel: the step "Selection — waiting for a re-score".
  - Topics: a notice with the number of posts left out; every past grouping is marked
    "earlier criteria"; there is no Create box for a grouping made with earlier criteria.
  - Settings: a next-steps card after new criteria are saved or restored.

**Rollout on the operator's «Εγκρίνω» to the four named actions:**
- The dry run on production matched a local rehearsal on the 17/12 copy:
  - scoring hash, active request and anonymise queue (170) unchanged;
  - 22 of 23 groupings get criteria (`cc1ef3d3`); the 24/07 one predates scoring;
  - last 30 days: 0 eligible, 28 left out;
  - the old 2- and 4-argument calls still work;
  - grants as intended.
- Then the apply; `schema_migrations` now records 0038.
- `cluster` v8 → v9 and `anonymize-worker` v14 → v15; a call without credentials gets 401
  from both.
- The site went live at `6c411c2`, bundle `index-fgdgceEG.js`, byte-identical to the local
  build and still `released:!1`.

Tests: Deno, 164 passed on a clean reset, including a new step in each of the cluster and
anonymize-worker suites. The browser was checked as a previewer and as a plain user, who sees
the old screens unchanged.

Ways back:
- redeploy `cluster` v8 / `anonymize-worker` v14 from `42ffd30`;
- 0038 only adds things, and the old screens do not call them.

**What the operator will see in preview now.** Settings say soil/regenerative, and only his 2
test posts carry such scores (20 and 0). So in preview:
- almost every post shows "Needs re-scoring";
- Topics leaves out the 28 anonymised posts of the last 30 days;
- no carousel can be made from the old groupings.

Before he releases step 1 he needs to decide between two options. Both change scores for
everyone:
- re-score with soil/regenerative;
- "Use these again" on the September criteria.

**Decided later on 21/12: keep the Settings as they are and release the steps one at a
time.** Settings stay soil/regenerative; nobody changes them for Gabriele.
- Every step is built and goes live hidden first. Each one has its own `released` switch in
  `lib/changes.ts`.
- Only once all steps are built does the operator release them, one at a time, each on his
  «εγκρίνω το βήμα N».
- Step 2 is data (the 73 sources), so it is imported on the day step 2 is released.
- Gabriele gets the email only at the end.
- Each session starts with a read-only check of his activity.

**Two fixes, live hidden 2026-12-21 (`9b56217`, `6105e92`, `index-DscCjeH9.js`).**
- **The Next bar** asked for a re-score first whenever a period held any post with earlier
  criteria. That was wrong: the rule already lets the current posts go on. The bar now gives
  the normal next step and adds "N posts scored with earlier criteria are left out;
  re-score them in Rating if you want them in". It points to "Needs re-scoring" only when
  nothing else can go on.
- **The Advanced detour.** In preview, Score all queues every post with no score before
  scoring (`queue_scoring` with `p_mode: 'unscored'`). That covers the 490 dead-lettered posts.
  - So for previewers the "Queue unscored" block is gone from Rating → Advanced.
  - The hints on unscored posts say "Score all in Rating scores it" in the post explanation
    and in the panel.
  - Plain users keep the old block and the old text.

Checks:
- Browser, both local accounts, 15- and 90-day periods.
- `npm run build` and oxlint clean.
- Pushed on the operator's «Ναι». The live bundle is byte-identical to the local build and
  still has `released:!1`.

**Step 1 audit against the 17/12 agreement (2026-12-21).**
- Every agreed piece is built:
  - Settings: save message, counts and confirm; description field; optional name; history
    with «Use these again».
  - Score all uses the current Settings.
  - Rating: notice, 3-colour bar and the period re-score.
  - Per post: badges, per-theme bars and the scored-with line; the panel history.
  - Rules: a threshold change does not make scores earlier, and engine-only differences are
    named.
  - The 0038 rule, and preview mode with Greek explanations.
- Open points:
  - **Production themes have no descriptions.** The AI sees "soil" and "regenerative" only.
    Descriptions should be written before any re-score, or a second re-score is needed.
    These are Gabriele's Settings: tell him first when step 1 is released. His Excel (8
    categories, 143 terms) can be offered as suggested text.
  - **The 20-post before/after test with the real AI (proposed 17/12) was not run.** Only the
    operator's 2 posts exist (93 → 20, 78 → 0). Running it would need an evaluation-only path,
    since every scoring today replaces the post's score in use. It is not needed: each post's
    history shows the before and the after.
  - **Until release, the old screens have two gaps.** Their Score all does not reach the
    490 old posts with no score (Advanced → Queue unscored does). Their Topics and carousel
    paths do not apply the 0038 rule. The risk is low: apart from the operator's 21/12 test,
    nobody has used the system since 14/12. At release, the old paths go.
- Production read-only, last 30 days: 201 posts, 0 unscored, 2 current, 199 earlier.
