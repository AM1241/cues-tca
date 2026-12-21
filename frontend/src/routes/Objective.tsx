import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useToast } from '../components/toast-context'
import { Spinner, ErrorNotice, Button, Badge, Card, Toggle, Field, TextInput, Modal, type BadgeTone } from '../components/ui'
import { CriteriaChips } from '../components/ScoringCriteria'
import { ChangeMark } from '../components/ChangeMark'
import { useChange } from '../lib/preview-context'
import { fmtDay } from '../lib/journey'
import type { Database } from '../lib/database.types'
import {
  criteriaTitle,
  criteriaTooltip,
  loadCriteriaHistory,
  loadCurrentCriteria,
  previewCriteria,
  restoreCriteria,
  setCriteriaName,
  syncCriteria,
  type CriteriaHistoryEntry,
  type CriteriaPreview,
  type CurrentCriteria,
} from '../lib/scoringCriteria'

type Config = Database['public']['Tables']['configurations']['Row']

// One theme as the scorer sees it. This list lives in `scoring_themes`, NOT in
// configurations.themes — the two used to be independent and nothing synced
// them, so removing a theme here changed the generator's prompt while the
// scorer carried on scoring it. scoring_themes is the source of truth because
// its theme_ids are immutable and referenced by every stored result;
// configurations.themes is now a mirror the RPC refreshes. See 0019.
// description: what counts for the theme, in the editor's words (0036).
type Theme = { theme_id: string; label: string; description: string }

const MAX_DESCRIPTION = 2000

/**
 * The scoring criteria an editor controls, as one comparable string: themes
 * (label + description, order/case/spacing ignored) and the domain. The same
 * rule as scoring_editorial_key in 0036, so "unsaved: new criteria" here means
 * exactly what the database will decide on save.
 */
function criteriaSignature(themes: Theme[], domain: string): string {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
  const parts = themes.map((t) => `${norm(t.label)}\u0001${norm(t.description)}`).sort()
  return `${parts.join('\u0002')}\u0003${norm(domain)}`
}

// The single editorial config row (id='default'). RLS in 0002 lets editors SELECT
// and UPDATE it, but not insert or delete: the pipeline assumes it always exists.
// company_aliases is a { alias: canonical } jsonb map.
type Draft = {
  editorial_domain: string
  domain_generic_entity: string
  domain_generic_entity_alt: string
  themes: Theme[]
  voice_tone: string
  voice_audience: string
  voice_style: string
  /** '' = follow the editorial brief (English by default). See 0034. */
  output_language: '' | 'en' | 'it'
  min_relevance_score: number
  cluster_similarity_threshold: number
  min_cluster_size: number
  anonymization_enabled: boolean
  anonymize_companies: boolean
  keep_public_bodies: boolean
  aliases: { key: string; value: string }[]
}

// Closed lists for the Voice dropdowns (UI-02). Proposed set, confirmed for
// the TechnoAlimenti trial — see docs/TCA_TRIAL_HANDOFF.md D-4.
const TONE_OPTIONS = [
  'Informative',
  'Analytical',
  'Practical',
  'Authoritative',
  'Conversational',
] as const

const AUDIENCE_OPTIONS = [
  'Industry professionals',
  'Policy and regulators',
  'Business decision-makers',
  'General public',
] as const

/** Same convention the seeded themes use: "talent development" -> talent_development. */
function toThemeId(label: string): string {
  return label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/(^_|_$)/g, '')
}

function toDraft(c: Config, themes: Theme[]): Draft {
  const aliasObj = (c.company_aliases ?? {}) as Record<string, string>
  return {
    editorial_domain: c.editorial_domain ?? '',
    domain_generic_entity: c.domain_generic_entity ?? '',
    domain_generic_entity_alt: c.domain_generic_entity_alt ?? '',
    themes,
    voice_tone: c.voice_tone ?? '',
    voice_audience: c.voice_audience ?? '',
    voice_style: c.voice_style ?? '',
    output_language: c.output_language === 'en' || c.output_language === 'it' ? c.output_language : '',
    min_relevance_score: Number(c.min_relevance_score),
    cluster_similarity_threshold: Number(c.cluster_similarity_threshold),
    min_cluster_size: Number(c.min_cluster_size),
    anonymization_enabled: c.anonymization_enabled,
    anonymize_companies: c.anonymize_companies,
    keep_public_bodies: c.keep_public_bodies,
    aliases: Object.entries(aliasObj).map(([key, value]) => ({ key, value })),
  }
}

export function Objective() {
  const toast = useToast()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [newTheme, setNewTheme] = useState('')

  // Scoring criteria (0036): what is in force, every set ever used, and the
  // signature of what was loaded, to tell when the draft makes new criteria.
  const [current, setCurrent] = useState<CurrentCriteria | null>(null)
  const [history, setHistory] = useState<CriteriaHistoryEntry[]>([])
  const [loadedSignature, setLoadedSignature] = useState('')
  const [preview, setPreview] = useState<Extract<CriteriaPreview, { changes: true }> | null>(null)
  const [newName, setNewName] = useState('')
  const [restoring, setRestoring] = useState<CriteriaHistoryEntry | null>(null)
  // After new criteria are saved or restored: what to do next, step by step (0038).
  const [nextSteps, setNextSteps] = useState<{ restored: number; restoredCriteria: boolean } | null>(null)
  // Step 1 (scoring criteria): until released, only in preview (lib/changes.ts).
  // Off, this screen saves and shows exactly what it did before 0036.
  const criteriaOn = useChange('scoring-criteria')

  const load = useCallback(async () => {
    const [cfg, themes] = await Promise.all([
      supabase.from('configurations').select('*').eq('id', 'default').single(),
      // Active themes only: retired ones stay in the table so historical
      // results keep resolving their theme_ids, but they are not part of the
      // objective any more. `*` so the screen still loads where the
      // description column (0036) does not exist yet.
      supabase.from('scoring_themes').select('*').eq('active', true).order('position'),
    ])
    if (cfg.error) return setError(cfg.error.message)
    if (themes.error) return setError(themes.error.message)
    if (cfg.data) {
      const d = toDraft(
        cfg.data,
        (themes.data ?? []).map((t) => ({ theme_id: t.theme_id, label: t.label, description: t.description ?? '' })),
      )
      setDraft(d)
      setLoadedSignature(criteriaSignature(d.themes, d.editorial_domain))
      setDirty(false)
    }
    // The criteria panels are extras: Settings still works if they fail.
    if (!criteriaOn) {
      setCurrent(null)
      setHistory([])
      return
    }
    const [cur, hist] = await Promise.all([loadCurrentCriteria().catch(() => null), loadCriteriaHistory().catch(() => [])])
    setCurrent(cur)
    setHistory(hist)
  }, [criteriaOn])

  useEffect(() => {
    load()
  }, [load])

  const criteriaChanged = useMemo(
    () => (criteriaOn && draft ? criteriaSignature(draft.themes, draft.editorial_domain) !== loadedSignature : false),
    [criteriaOn, draft, loadedSignature],
  )

  function patch(p: Partial<Draft>) {
    setDraft((d) => (d ? { ...d, ...p } : d))
    setDirty(true)
  }

  function themesPayload(d: Draft) {
    return d.themes.map((t, i) => ({
      theme_id: t.theme_id,
      label: t.label,
      // Without step 1 the key is left out, and set_scoring_themes then keeps
      // whatever description a theme has (0036): this screen must not wipe one
      // written in preview.
      ...(criteriaOn ? { description: t.description.trim() || null } : {}),
      position: i + 1,
      active: true,
    }))
  }

  /**
   * Save, asking first when the themes or the domain make new scoring
   * criteria: how many posts will then carry a score from earlier criteria,
   * and how many get a stored score back.
   */
  async function save() {
    if (!draft) return
    if (draft.themes.some((t) => t.description.length > MAX_DESCRIPTION)) {
      return toast.error(`A theme description can be at most ${MAX_DESCRIPTION} characters.`)
    }
    if (criteriaChanged) {
      setSaving(true)
      try {
        const p = await previewCriteria(
          draft.themes.map((t) => ({ label: t.label, description: t.description.trim() || undefined })),
          draft.editorial_domain.trim(),
        )
        setSaving(false)
        if (p.changes) {
          setNewName(p.name ?? '')
          setPreview(p)
          return
        }
      } catch (e) {
        setSaving(false)
        return toast.error((e as Error).message)
      }
    }
    await doSave(null)
  }

  async function doSave(nameForNewCriteria: string | null) {
    if (!draft) return
    setSaving(true)
    setError(null)
    const aliases: Record<string, string> = {}
    for (const { key, value } of draft.aliases) {
      const k = key.trim()
      if (k) aliases[k] = value.trim()
    }
    // Themes go through the RPC, not this UPDATE: it is what keeps
    // scoring_themes (the scorer's list) and configurations.themes in step, and
    // it retires dropped themes rather than deleting ids that stored results
    // still reference.
    const { error: themesError } = await supabase.rpc('set_scoring_themes', {
      p_themes: themesPayload(draft),
    })
    if (themesError) {
      setSaving(false)
      return toast.error(themesError.message)
    }

    const { error } = await supabase
      .from('configurations')
      .update({
        editorial_domain: draft.editorial_domain.trim(),
        domain_generic_entity: draft.domain_generic_entity.trim(),
        domain_generic_entity_alt: draft.domain_generic_entity_alt.trim(),
        voice_tone: draft.voice_tone.trim() || null,
        voice_audience: draft.voice_audience.trim() || null,
        voice_style: draft.voice_style.trim() || null,
        output_language: draft.output_language || null,
        min_relevance_score: draft.min_relevance_score,
        cluster_similarity_threshold: draft.cluster_similarity_threshold,
        min_cluster_size: draft.min_cluster_size,
        anonymization_enabled: draft.anonymization_enabled,
        anonymize_companies: draft.anonymize_companies,
        keep_public_bodies: draft.keep_public_bodies,
        company_aliases: aliases,
      })
      .eq('id', 'default')
    if (error) {
      setSaving(false)
      return toast.error(error.message)
    }

    if (!criteriaOn) {
      // As before step 1: saved, nothing else.
      setSaving(false)
      setDirty(false)
      return toast.success('Settings saved')
    }

    // Settings take effect at once: scoring switches to these criteria, and any
    // post with a stored score for them gets it back (0036).
    let restored = 0
    try {
      const sync = await syncCriteria()
      restored = sync.restored
      if (nameForNewCriteria !== null) await setCriteriaName(sync.editorial_key, nameForNewCriteria)
    } catch (e) {
      setSaving(false)
      await load()
      return toast.error(`Settings saved, but scoring could not switch to them: ${(e as Error).message}`)
    }
    setSaving(false)
    await load()
    if (nameForNewCriteria !== null) {
      setNextSteps({ restored, restoredCriteria: false })
      toast.success(
        `Settings saved. New posts are scored with the new criteria${
          restored > 0 ? `; ${restored} post${restored === 1 ? '' : 's'} got back a score already made with them` : ''
        }.`,
      )
    } else {
      toast.success('Settings saved')
    }
  }

  async function confirmRestore(entry: CriteriaHistoryEntry) {
    setRestoring(null)
    setSaving(true)
    try {
      const r = await restoreCriteria(entry.editorial_key)
      await load()
      setNextSteps({ restored: r.restored, restoredCriteria: true })
      toast.success(
        `Using these criteria again. ${r.restored} post${r.restored === 1 ? '' : 's'} got ${r.restored === 1 ? 'its' : 'their'} score for them back, with no new AI calls.`,
      )
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function rename(entry: CriteriaHistoryEntry, name: string) {
    try {
      await setCriteriaName(entry.editorial_key, name)
      await load()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  if (error) return <ErrorNotice message={error} />
  if (!draft) return <Spinner label="Loading objective…" />

  return (
    <div className="max-w-2xl">
      <div className="mb-2 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Settings</h1>
        <div className="flex items-center gap-3">
          {dirty && (
            <span className="text-sm text-amber-600">unsaved changes</span>
          )}
          <Button variant="primary" onClick={save} disabled={saving || !dirty}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
      {criteriaOn ? (
        <p className="mb-6 text-sm text-slate-500">
          Grouped by which screen a change actually reaches — every group below names it.
          Nothing is redone on its own: Rating still needs Score, Topics still needs Run
          clustering. From the moment you save, new scoring uses these settings; posts
          already scored keep their score until you re-score them on Rating.
        </p>
      ) : (
        <p className="mb-6 text-sm text-slate-500">
          Grouped by which screen a change actually reaches — every group below names it.
          Nothing here takes effect on its own: Rating still needs Score now, Topics still
          needs Run clustering, on the settings that were active at the time.
        </p>
      )}

      {nextSteps && (
        <ChangeMark change="scoring-criteria" item="settings-next" className="mb-6">
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 px-4 py-3 text-sm text-slate-700">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-slate-900">
                {nextSteps.restoredCriteria ? 'These criteria are in use again.' : 'New scoring criteria saved.'}
              </p>
              <button className="text-xs text-slate-500 underline" onClick={() => setNextSteps(null)}>
                dismiss
              </button>
            </div>
            <p className="mt-1">
              {nextSteps.restored > 0 &&
                `${nextSteps.restored} post${nextSteps.restored === 1 ? '' : 's'} got back a score already made with them. `}
              Only posts scored with these criteria go on to Topics and into a carousel. Posts scored with other criteria keep
              their score, but wait until they are re-scored. To make a carousel:
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                <strong>Rating</strong>: re-score the posts of your working period (tab <em>Needs re-scoring</em>, button{' '}
                <em>Re-score … with the current criteria</em>).
              </li>
              <li>
                <strong>Topics</strong>: anonymise them and run clustering.
              </li>
              <li>
                <strong>Topics</strong>: create the carousel.
              </li>
            </ol>
            <Link
              to="/posts?tab=rescore"
              className="mt-3 inline-block rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Go to Rating →
            </Link>
          </div>
        </ChangeMark>
      )}

      {/* ============================================================ */}
      <StageHeader
        n={1}
        title="Scope"
        reaches={['Rating', 'Topics']}
        detail="The domain and the themes are read almost everywhere: they shape the scoring rubric, name the clusters, and appear in the final text's brief. Get these right first — everything else narrows within them."
      />

      <Section title="Domain">
        <TextField
          label="Domain"
          value={draft.editorial_domain}
          onChange={(v) => patch({ editorial_domain: v })}
        />
        <p className="mt-2 text-sm text-slate-500">
          A post outside this domain scores <strong>0 on every theme</strong>, however
          strongly it matches one in the abstract — an unrelated sector's
          sustainability story is not a sustainability story for this domain.
        </p>
      </Section>

      <Section
        title="Themes"
        hint={
          criteriaOn
            ? 'The angles Rating scores each item against, within the domain above. Under each theme you can say in your own words what counts for it: the scorer reads it with the theme.'
            : 'The angles Rating scores each item against, within the domain above.'
        }
      >
        {criteriaOn && current && (
          <ChangeMark change="scoring-criteria" item="settings-criteria-box" className="mb-5 mt-5">
          <div
            className={`rounded-md border px-3 py-2 text-xs ${
              criteriaChanged ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {criteriaChanged ? (
              <p>
                <span className="font-semibold">Unsaved: these changes make new scoring criteria.</span> On Save you will see
                how many scored posts this affects before anything changes.
              </p>
            ) : (
              <p title={criteriaTooltip(current)}>
                <span className="font-semibold text-slate-700">Scoring criteria in use</span>
                {current.name ? ` · ${current.name}` : ''}
                {current.applied && current.since
                  ? ` · since ${fmtDay(current.since)}`
                  : ' · Rating switches to them at the next Score'}
                {' · '}
                <a href="#criteria-history" className="underline hover:text-slate-900">
                  history
                </a>
              </p>
            )}
          </div>
          </ChangeMark>
        )}
        {!criteriaOn && (
          // As before step 1: the themes as removable chips.
          <div className="flex flex-wrap gap-2">
            {draft.themes.map((t) => (
              <span key={t.theme_id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-3 pr-2 text-sm">
                {t.label}
                <Button
                  variant="ghost"
                  onClick={() => patch({ themes: draft.themes.filter((x) => x.theme_id !== t.theme_id) })}
                  className="text-slate-400 hover:text-slate-700"
                  aria-label={`Remove ${t.label}`}
                >
                  ×
                </Button>
              </span>
            ))}
          </div>
        )}
        {criteriaOn && (
        <ChangeMark change="scoring-criteria" item="settings-descriptions" className="mt-6">
        <div className="space-y-3">
          {draft.themes.map((t, i) => (
            <div key={t.theme_id} className="rounded-md border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-900">{t.label}</span>
                <Button
                  variant="ghost"
                  onClick={() =>
                    patch({
                      themes: draft.themes.filter((x) => x.theme_id !== t.theme_id),
                    })
                  }
                  className="px-1 text-slate-400 hover:text-slate-700"
                  aria-label={`Remove ${t.label}`}
                  title="Remove this theme"
                >
                  ×
                </Button>
              </div>
              <textarea
                value={t.description}
                onChange={(e) => {
                  const next = [...draft.themes]
                  next[i] = { ...next[i], description: e.target.value }
                  patch({ themes: next })
                }}
                rows={t.description.length > 160 ? 4 : 2}
                maxLength={MAX_DESCRIPTION}
                placeholder="What counts for this theme (optional), in your own words: keywords, examples, what to leave out…"
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm placeholder:text-slate-400"
                aria-label={`What counts for ${t.label}`}
              />
              {t.description.length > MAX_DESCRIPTION * 0.8 && (
                <p className="mt-0.5 text-right text-[11px] text-slate-400">
                  {t.description.length} / {MAX_DESCRIPTION}
                </p>
              )}
            </div>
          ))}
        </div>
        </ChangeMark>
        )}
        <div className="mt-3 flex gap-2">
          <TextInput
            value={newTheme}
            onChange={(e) => setNewTheme(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              const label = newTheme.trim()
              const theme_id = toThemeId(label)
              if (theme_id && !draft.themes.some((x) => x.theme_id === theme_id))
                patch({ themes: [...draft.themes, { theme_id, label, description: '' }] })
              setNewTheme('')
            }}
            placeholder="Add a theme and press Enter"
            className="flex-1 py-1.5 text-sm"
          />
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Removing a theme retires it rather than deleting it — posts already scored
          keep referring to it, so their history stays readable.
          {criteriaOn &&
            ' Changing a theme, its description or the domain makes new scoring criteria: posts already scored keep their score, marked “earlier criteria” on Rating, until you re-score them.'}
        </p>
      </Section>

      {criteriaOn && history.length > 0 && (
        <ChangeMark change="scoring-criteria" item="settings-history" className="mb-8">
          <CriteriaHistoryCard
            entries={history}
            currentDomain={current?.domain ?? null}
            busy={saving}
            dirty={dirty}
            onRestore={(e) => (dirty ? toast.error('Save or undo your changes first.') : setRestoring(e))}
            onRename={rename}
          />
        </ChangeMark>
      )}

      {/* ============================================================ */}
      {/*
        THE SCORING ENGINE IS DELIBERATELY NOT ON THIS SCREEN.

        It used to be here: a closed dropdown for the model's pinned build and
        one for how per-theme scores combine. The first reader outside the team
        asked for it to be taken away — it is an implementation detail to an
        editor, and nothing about writing a publication is decided by it.

        Removed from the form AND from the UPDATE, not merely hidden. A form
        that still writes a field it does not show will happily overwrite a
        value changed elsewhere with whatever it loaded; now this screen cannot
        touch those three columns at all.

        Where it lives now: `configurations.scoring_model`,
        `.scoring_model_snapshot` and `.aggregation_strategy`, changed by SQL
        or in the Supabase dashboard. The build is
        `gpt-5.4-nano-2026-03-17`, which every function also hardcodes as its
        own default. The reason it became a closed list in the first place is
        still true and still matters: `scoring_model_snapshot` is sent verbatim
        to OpenAI, so a wrong value does not fail on save — it fails silently
        on every score afterwards. Anyone editing it by hand has lost the
        guard-rail the dropdown provided, so check it against a real score run.
      */}
      <StageHeader
        n={2}
        title="Deciding what's relevant"
        reaches={['Rating']}
        detail="Controls the Rating screen only: which scored items are worth carrying forward at all."
      />

      <Section
        title="Relevance threshold"
        hint="Posts below this score are excluded from BOTH anonymisation and the final text — not generation alone."
      >
        <div className="flex items-center gap-4">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={draft.min_relevance_score}
            onChange={(e) =>
              patch({ min_relevance_score: Number(e.target.value) })
            }
            className="w-64"
          />
          <span className="w-10 text-right font-semibold tabular-nums">
            {draft.min_relevance_score}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          A post scoring below this never becomes eligible for Anonymise now on
          Topics either — this is the one setting that reaches two screens at once.
        </p>
      </Section>

      {/* ============================================================ */}
      <StageHeader
        n={3}
        title="Anonymising and grouping"
        reaches={['Topics']}
        detail="Everything here runs on the Topics screen: what a company name becomes once hidden, which names are hidden at all, and how similar posts are grouped into the themes a post or carousel is built from."
      />

      <Section
        title="Anonymised wording"
        hint="What a hidden company becomes in the text — for the source itself, and for a second organisation named in the same post."
      >
        <div className="space-y-3">
          <TextField
            label="Anonymised company wording"
            value={draft.domain_generic_entity}
            onChange={(v) => patch({ domain_generic_entity: v })}
          />
          <TextField
            label="…and for a second organisation in the same post"
            value={draft.domain_generic_entity_alt}
            onChange={(v) => patch({ domain_generic_entity_alt: v })}
          />
        </div>
      </Section>

      <Section title="Anonymisation">
        <div className="space-y-2">
          <Toggle
            label="Anonymisation enabled"
            checked={draft.anonymization_enabled}
            onChange={(v) => patch({ anonymization_enabled: v })}
          />
          <Toggle
            label="Anonymise company names"
            checked={draft.anonymize_companies}
            onChange={(v) => patch({ anonymize_companies: v })}
          />
          <Toggle
            label="Keep public bodies (don't anonymise)"
            checked={draft.keep_public_bodies}
            onChange={(v) => patch({ keep_public_bodies: v })}
          />
        </div>
      </Section>

      <Section
        title="Company and brand names"
        hint="Any name on the left is replaced by the text on the right, in post text and in hashtags."
      >
        <p className="mb-3 text-sm text-slate-500">
          The anonymiser derives a source's own name from its label. Product brands
          it cannot — <em>Carpano</em> never appears in
          “Fratelli Branca Distillerie”, and the entity extractor skips it as the
          source's own. List those here.
        </p>
        <div className="space-y-2">
          {draft.aliases.map((a, i) => (
            <div key={i} className="flex gap-2">
              <TextInput
                value={a.key}
                onChange={(e) => {
                  const next = [...draft.aliases]
                  next[i] = { ...next[i], key: e.target.value }
                  patch({ aliases: next })
                }}
                placeholder="name in the text"
                className="flex-1 py-1.5 text-sm"
              />
              <TextInput
                value={a.value}
                onChange={(e) => {
                  const next = [...draft.aliases]
                  next[i] = { ...next[i], value: e.target.value }
                  patch({ aliases: next })
                }}
                placeholder="replace with"
                className="flex-1 py-1.5 text-sm"
              />
              <Button
                variant="ghost"
                onClick={() =>
                  patch({ aliases: draft.aliases.filter((_, j) => j !== i) })
                }
                className="px-2 text-slate-400 hover:text-slate-700"
                aria-label="Remove alias"
              >
                ×
              </Button>
            </div>
          ))}
          <Button
            variant="ghost"
            onClick={() =>
              patch({ aliases: [...draft.aliases, { key: '', value: '' }] })
            }
          >
            + Add alias
          </Button>
        </div>
      </Section>

      <Section
        title="Clustering"
        hint="How anonymised posts are grouped into themes, still on the Topics screen."
      >
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">
              Similarity threshold
            </span>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={0.5}
                max={0.95}
                step={0.01}
                value={draft.cluster_similarity_threshold}
                onChange={(e) =>
                  patch({ cluster_similarity_threshold: Number(e.target.value) })
                }
                className="w-64"
              />
              <span className="w-12 text-right font-semibold tabular-nums">
                {draft.cluster_similarity_threshold.toFixed(2)}
              </span>
            </div>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">
              Minimum cluster size
            </span>
            <input
              type="number"
              min={2}
              max={20}
              value={draft.min_cluster_size}
              onChange={(e) => patch({ min_cluster_size: Number(e.target.value) })}
              className="w-24 rounded-md border border-slate-300 px-3 py-2"
            />
          </label>
        </div>
      </Section>

      {/* ============================================================ */}
      <StageHeader
        n={4}
        title="Writing the final text"
        reaches={['Topics']}
        detail="Read only when a post or carousel is actually written on the Topics screen's Create the carousel button. Nothing here touches scoring or anonymisation."
      />

      {/* A dedicated control, asked for in the call of 2026-11-06: language
          written into the brief gave English in 4 of 7 publications. */}
      <Section
        title="Output language"
        hint="The language of the post and the carousel. It overrides anything the brief says about language; the source posts can be in any language."
      >
        <select
          value={draft.output_language}
          onChange={(e) => patch({ output_language: e.target.value as Draft['output_language'] })}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          aria-label="Output language"
        >
          <option value="it">Italiano</option>
          <option value="en">English</option>
          <option value="">As the editorial brief says (English if it names none)</option>
        </select>
        <p className="mt-2 text-xs text-slate-500">
          Applies to the next post or carousel you create; nothing already written changes.
        </p>
      </Section>

      <Section
        title="Editorial brief"
        hint="The main instruction: what this post or carousel is trying to say, and why. This is the field that used to be labelled “Style” — it is a direction, not a stylistic descriptor."
      >
        <label className="block text-sm">
          <textarea
            value={draft.voice_style}
            onChange={(e) => patch({ voice_style: e.target.value })}
            rows={3}
            placeholder="e.g. Highlight how organisations in this sector communicate change, value and responsibility, and give the institutional context around them."
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <p className="mt-2 text-xs text-slate-500">
          Left blank, the generator falls back to a generic sentence built from the
          Domain above — usable, but worth writing your own once you know what this
          post or carousel is actually for.
        </p>
      </Section>

      <Section title="Voice" hint="Shorter dials on the same text — tone and who it's written for.">
        <div className="space-y-3">
          <SelectField
            label="Tone"
            value={draft.voice_tone}
            options={TONE_OPTIONS}
            onChange={(v) => patch({ voice_tone: v })}
          />
          <SelectField
            label="Audience"
            value={draft.voice_audience}
            options={AUDIENCE_OPTIONS}
            onChange={(v) => patch({ voice_audience: v })}
          />
        </div>
      </Section>

      {preview && (
        <Modal onClose={() => setPreview(null)}>
          <ChangeMark change="scoring-criteria" item="settings-confirm" className="p-1">
          <h2 className="text-lg font-semibold text-slate-900">Save new scoring criteria?</h2>
          <div className="mt-3 space-y-3 text-sm text-slate-600">
            <div className="rounded-md bg-slate-50 px-3 py-2">
              <p className="mb-1 text-xs text-slate-500">New criteria</p>
              <CriteriaChips themes={draft.themes.map((t) => ({ label: t.label, description: t.description.trim() || undefined }))} />
              {draft.editorial_domain.trim() !== (current?.domain ?? '').trim() && (
                <p className="mt-1 text-xs text-slate-500">Domain: {draft.editorial_domain.trim()}</p>
              )}
            </div>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>{preview.posts_current}</strong> post{preview.posts_current === 1 ? '' : 's'} scored with the
                current criteria ({preview.posts_current_last_30_days} published in the last 30 days) will show as{' '}
                <em>earlier criteria</em> on Rating. Their scores are kept in each post's history.
              </li>
              {preview.posts_restorable > 0 && (
                <li>
                  <strong>{preview.posts_restorable}</strong> post{preview.posts_restorable === 1 ? ' has' : 's have'} been
                  scored with these criteria before and get that score back now, at no cost.
                </li>
              )}
              <li>
                New posts are scored with the new criteria. Only posts scored with them go on to Topics and into a
                carousel: before the next carousel, re-score the working period on Rating. Nothing is re-scored by itself.
              </li>
            </ul>
            <Field label="Name these criteria (optional)">
              <TextInput
                value={newName}
                maxLength={80}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Soil focus — left empty, the themes are shown instead"
              />
            </Field>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" className="px-4 py-2" onClick={() => setPreview(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={saving}
              onClick={() => {
                setPreview(null)
                doSave(newName.trim())
              }}
            >
              Save
            </Button>
          </div>
          </ChangeMark>
        </Modal>
      )}

      {restoring && (
        <Modal onClose={() => setRestoring(null)}>
          <h2 className="text-lg font-semibold text-slate-900">Use these criteria again?</h2>
          <div className="mt-3 space-y-3 text-sm text-slate-600">
            <div className="rounded-md bg-slate-50 px-3 py-2">
              {restoring.name && <p className="mb-1 text-sm font-medium text-slate-800">{restoring.name}</p>}
              <CriteriaChips themes={restoring.themes} />
              {restoring.domain && <p className="mt-1 text-xs text-slate-500">Domain: {restoring.domain}</p>}
            </div>
            <p>
              The themes, their descriptions and the domain in Settings become these again, and every post once scored
              with them uses that score again, with no new AI calls
              {restoring.posts_scored > restoring.posts_current ? (
                <>
                  : <strong>{restoring.posts_scored - restoring.posts_current}</strong> post
                  {restoring.posts_scored - restoring.posts_current === 1 ? ' gets its' : 's get their'} score back now
                  {restoring.posts_current > 0 && `, ${restoring.posts_current} still have it`}.
                </>
              ) : (
                '.'
              )}
            </p>
            <p className="text-xs text-slate-500">
              Scores made with the criteria in use now are kept, and come back the same way if you return to them.
            </p>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" className="px-4 py-2" onClick={() => setRestoring(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={() => confirmRestore(restoring)}>
              Use these again
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

/**
 * Every set of scoring criteria production scoring has used, newest first,
 * with the one in force on top. A set with no post carrying its scores any
 * more (an early test, say) is folded away under "older".
 */
function CriteriaHistoryCard({
  entries,
  currentDomain,
  busy,
  dirty,
  onRestore,
  onRename,
}: {
  entries: CriteriaHistoryEntry[]
  currentDomain: string | null
  busy: boolean
  dirty: boolean
  onRestore: (e: CriteriaHistoryEntry) => void
  onRename: (e: CriteriaHistoryEntry, name: string) => void
}) {
  const [showOlder, setShowOlder] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState('')
  if (entries.length === 0) return null
  const main = entries.filter((e) => e.is_current || e.posts_current > 0)
  const older = entries.filter((e) => !e.is_current && e.posts_current === 0)
  const shown = showOlder ? [...main, ...older] : main

  return (
    <div id="criteria-history">
    <Card className="mb-6">
      <h2 className="font-semibold">Scoring criteria history</h2>
      <p className="mb-3 mt-0.5 text-sm text-slate-500">
        Every set of themes Rating has scored with. Scores made with the same criteria are comparable. Going back to a
        set brings its scores back without new AI calls.
      </p>
      <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
        {shown.map((e) => (
          <li key={e.editorial_key} className={`px-3 py-2.5 ${e.is_current ? 'bg-emerald-50/50' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0" title={criteriaTooltip(e)}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${e.is_current ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                  {e.name && <span className="text-sm font-semibold text-slate-900">{e.name}</span>}
                  <CriteriaChips themes={e.themes} max={4} />
                  {e.is_current && (
                    <span className="rounded bg-slate-900 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-white">
                      in use
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {e.last_scored
                    ? `Scored with: ${fmtDay(e.first_scored!)}${
                        fmtDay(e.first_scored!) !== fmtDay(e.last_scored) ? ` – ${fmtDay(e.last_scored)}` : ''
                      }`
                    : 'Not used for scoring yet'}
                  {' · '}
                  {e.posts_current} post{e.posts_current === 1 ? '' : 's'} carry a score from it now
                  {(() => {
                    const n = e.themes.filter((t) => t.description).length
                    return n > 0 ? ` · ${n} theme${n === 1 ? '' : 's'} with a description` : ''
                  })()}
                  {e.domain && e.domain.trim() !== (currentDomain ?? '').trim() && ` · domain: ${e.domain}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-xs">
                <button
                  className="text-slate-500 underline hover:text-slate-900"
                  onClick={() => {
                    setEditing(e.editorial_key)
                    setNameDraft(e.name ?? '')
                  }}
                >
                  {e.name ? 'Rename' : 'Name'}
                </button>
                {e.can_restore && (
                  <Button
                    onClick={() => onRestore(e)}
                    disabled={busy}
                    title={dirty ? 'Save or undo your changes first' : `Put these themes back in Settings: ${criteriaTitle(e, 6)}`}
                  >
                    Use these again
                  </Button>
                )}
              </div>
            </div>
            {editing === e.editorial_key && (
              <div className="mt-2 flex gap-2">
                <TextInput
                  autoFocus
                  value={nameDraft}
                  maxLength={80}
                  onChange={(ev) => setNameDraft(ev.target.value)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter') {
                      setEditing(null)
                      onRename(e, nameDraft.trim())
                    }
                    if (ev.key === 'Escape') setEditing(null)
                  }}
                  placeholder="A short name; empty shows the themes"
                  className="flex-1 py-1.5 text-sm"
                />
                <Button
                  variant="primary"
                  onClick={() => {
                    setEditing(null)
                    onRename(e, nameDraft.trim())
                  }}
                >
                  Save name
                </Button>
                <Button variant="ghost" className="px-2" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {older.length > 0 && (
        <button className="mt-2 text-xs text-slate-500 underline hover:text-slate-900" onClick={() => setShowOlder((v) => !v)}>
          {showOlder ? 'Hide older criteria' : `Show ${older.length} older (no post carries their scores now)`}
        </button>
      )}
    </Card>
    </div>
  )
}

const STAGE_TONES: Record<string, BadgeTone> = {
  Rating: 'info',
  Topics: 'violet',
}

/**
 * One per pipeline stage. Exists because the flat stack of sections this
 * screen used to be gave no indication of where a change actually landed —
 * an operator could not tell "Style" only ever reached Generate, or that
 * Relevance threshold reaches both Rating and Topics, without reading the
 * source. The `reaches` badges are the same names as the nav bar and the
 * button an operator will actually press next.
 */
function StageHeader({
  n,
  title,
  reaches,
  detail,
}: {
  n: number
  title: string
  reaches: string[]
  detail: string
}) {
  return (
    <div className="mb-3 mt-8 first:mt-0">
      <div className="flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
          {n}
        </span>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <span className="text-slate-300">·</span>
        <div className="flex gap-1.5">
          {reaches.map((r) => (
            <Badge key={r} tone={STAGE_TONES[r] ?? 'neutral'}>
              → {r}
            </Badge>
          ))}
        </div>
      </div>
      <p className="mt-1 text-sm text-slate-500">{detail}</p>
    </div>
  )
}

/** Objective's grouped-setting panel: a title, an optional hint, and content — built on the shared Card. */
function Section({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <Card className="mb-6">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 mb-3 text-sm text-slate-500">{hint}</p>}
      {!hint && <div className="mb-3" />}
      {children}
    </Card>
  )
}

/** Thin wrapper over the shared Field+TextInput matching this screen's plain label/value/onChange(v) call sites. */
function TextField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <Field label={label}>
      <TextInput value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

/**
 * A closed list of options, matching TextField's label/value/onChange(v) shape.
 * The stored value is always kept as an option even when it is not in `options`,
 * so an existing configuration written before this list existed — or set by hand —
 * is shown rather than silently swapped for the first option on save.
 */
function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: readonly string[]
  onChange: (v: string) => void
}) {
  const allOptions = !value ? ['', ...options] : options.includes(value) ? options : [value, ...options]
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-3 py-2"
      >
        {allOptions.map((o) => (
          <option key={o || '(blank)'} value={o}>
            {o || 'Not set'}
          </option>
        ))}
      </select>
    </Field>
  )
}
