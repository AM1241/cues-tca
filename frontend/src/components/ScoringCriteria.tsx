import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtDay, fmtPeriod, type Period } from '../lib/journey'
import {
  criteriaTitle,
  criteriaTooltip,
  differsPhrase,
  type CriteriaTheme,
  type Differs,
  type PeriodStatus,
  type ScoreHistoryEntry,
} from '../lib/scoringCriteria'
import { Button } from './ui'

/**
 * The pieces of UI that say which scoring criteria are in force and which
 * criteria a score was made with (0036). Shared by Rating, the post panel and
 * Settings, so the same words and colours mean the same thing everywhere:
 *   emerald = scored with the current criteria
 *   amber   = scored with earlier criteria (not comparable)
 *   slate   = not scored yet
 */

/** Theme labels as small chips; a description shows on hover and as a dot. */
export function CriteriaChips({ themes, max }: { themes: CriteriaTheme[]; max?: number }) {
  const shown = max && themes.length > max ? themes.slice(0, max) : themes
  const rest = themes.length - shown.length
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {shown.map((t) => (
        <span
          key={t.label}
          title={t.description ? `${t.label}: ${t.description}` : t.label}
          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
        >
          {t.label}
          {t.description && <span className="h-1.5 w-1.5 rounded-full bg-slate-400" aria-label="has a description" />}
        </span>
      ))}
      {rest > 0 && (
        <span className="text-xs text-slate-500" title={themes.slice(shown.length).map((t) => t.label).join(', ')}>
          +{rest} more
        </span>
      )}
    </span>
  )
}

/** The three-colour bar: how much of the period is current, earlier, unscored. */
function StateBar({ counts }: { counts: PeriodStatus['counts'] }) {
  const total = Math.max(1, counts.total)
  const pct = (n: number) => `${(100 * n) / total}%`
  return (
    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden>
      <div className="bg-emerald-500" style={{ width: pct(counts.current) }} />
      <div className="bg-amber-400" style={{ width: pct(counts.earlier) }} />
    </div>
  )
}

/**
 * Top of Rating: the criteria in force, since when, and how the working period
 * stands against them, with the one next step that makes it consistent.
 */
export function CriteriaStrip({
  status,
  period,
  busy,
  criteriaFilter,
  onFilter,
  onRescore,
}: {
  status: PeriodStatus
  period: Period
  busy: boolean
  criteriaFilter: 'all' | 'current' | 'earlier'
  onFilter: (f: 'all' | 'current' | 'earlier') => void
  onRescore: () => void
}) {
  const { criteria: c, counts } = status
  const allCurrent = counts.total > 0 && counts.current === counts.total
  return (
    <section className="mb-4 overflow-hidden rounded-lg border border-slate-200 bg-white" aria-label="Scoring criteria">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Scoring criteria</p>
          <div className="mt-1 flex flex-wrap items-center gap-2" title={criteriaTooltip(c)}>
            {c.name && <span className="text-sm font-semibold text-slate-900">{c.name}</span>}
            <CriteriaChips themes={c.themes} max={6} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {c.domain ? <>Domain: {c.domain} · </> : null}Pass mark {c.threshold}
          </p>
        </div>
        <div className="text-right text-xs text-slate-500">
          {c.applied && c.since ? (
            <p>
              In use since <span className="font-medium text-slate-700">{fmtDay(c.since)}</span>
            </p>
          ) : (
            <p className="max-w-[16rem] text-amber-700">
              Changed in Settings. Scoring switches to these criteria at the next Score.
            </p>
          )}
          <Link to="/objective" className="mt-1 inline-block font-medium text-slate-600 underline hover:text-slate-900">
            Change in Settings
          </Link>
        </div>
      </div>

      <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-medium text-slate-600">
            This period · {fmtPeriod(period)} · {counts.total} post{counts.total === 1 ? '' : 's'}
          </p>
          {allCurrent && <p className="text-xs font-medium text-emerald-700">✓ Every post in this period uses the current criteria.</p>}
        </div>
        <StateBar counts={counts} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <FilterChip
              active={criteriaFilter === 'current'}
              onClick={() => onFilter(criteriaFilter === 'current' ? 'all' : 'current')}
              dot="bg-emerald-500"
              label={`${counts.current} with the current criteria`}
            />
            <FilterChip
              active={criteriaFilter === 'earlier'}
              onClick={() => onFilter(criteriaFilter === 'earlier' ? 'all' : 'earlier')}
              dot="bg-amber-400"
              label={`${counts.earlier} with earlier criteria`}
              disabled={counts.earlier === 0}
            />
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full border border-slate-300 bg-white" />
              {counts.unscored} not scored yet
            </span>
          </div>
          {counts.earlier > 0 && (
            <Button
              variant={counts.unscored === 0 ? 'primary' : 'secondary'}
              onClick={onRescore}
              disabled={busy}
              title="Scores again, with the current criteria, the posts of this period that were scored with earlier ones"
            >
              Re-score {counts.earlier} with the current criteria
            </Button>
          )}
        </div>
        {counts.earlier > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            Scores made with earlier criteria are not comparable with the current ones. Use the filters to rank like
            with like, or re-score them; their earlier scores stay in each post's history.
          </p>
        )}
      </div>
    </section>
  )
}

function FilterChip({
  active,
  onClick,
  dot,
  label,
  disabled = false,
}: {
  active: boolean
  onClick: () => void
  dot: string
  label: string
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={active ? 'Show all posts again' : 'Show only these posts'}
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 ${
        active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-200/60'
      } disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent`}
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </button>
  )
}

/**
 * One line above a post's theme scores: which criteria those bars come from.
 * Without it, the September themes on an old score read as if they were the
 * themes in Settings now (the operator's question of 2026-12-21).
 */
export function ScoredWithLine({
  state,
  differs,
  scoredAt,
  current,
}: {
  state: 'current' | 'earlier'
  differs: Differs[]
  scoredAt: string | null
  current: { name: string | null; themes: CriteriaTheme[] }
}) {
  const when = scoredAt ? ` ${fmtDay(scoredAt)}` : ''
  const labels = current.themes.map((t) => t.label)
  const now = current.name?.trim() || (labels.length <= 3 ? labels.join(', ') : `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`)
  if (state === 'current') {
    return (
      <span className="block text-[11px] leading-snug text-emerald-700" title={`These theme scores were made with the criteria now in Settings: ${labels.join(', ')}.`}>
        Scored{when} with the current themes
      </span>
    )
  }
  const text = differs.includes('themes')
    ? `Scored${when} with earlier themes (now: ${now})`
    : `Scored${when} with ${differsPhrase(differs)}`
  return (
    <span
      className="block text-[11px] leading-snug text-amber-800"
      title={`These theme scores were made${when ? ` on${when}` : ''} with ${differsPhrase(differs)}. The themes in Settings now are: ${
        labels.join(', ') || 'none'
      }. Re-score this period from the strip at the top of Rating to score it with them.`}
    >
      {text}
    </span>
  )
}

/** On a row: this score was made with earlier criteria. */
export function EarlierCriteriaBadge({ differs, scoredAt }: { differs: Differs[]; scoredAt: string | null }) {
  return (
    <span
      className="mt-1 inline-block whitespace-nowrap rounded bg-amber-100 px-1.5 py-px text-[10px] font-semibold text-amber-800"
      title={`Scored${scoredAt ? ` on ${fmtDay(scoredAt)}` : ''} with ${differsPhrase(differs)}. Not comparable with scores made with the current criteria. Open the post to see its scoring history.`}
    >
      earlier criteria
    </span>
  )
}

/**
 * Every score a post has had, newest first, each with the criteria it was made
 * with and whether it compares with the current ones.
 */
export function ScoringHistory({ entries }: { entries: ScoreHistoryEntry[] }) {
  const [open, setOpen] = useState<string | null>(null)
  if (entries.length === 0) return null
  const current = entries.find((e) => e.is_current) ?? null
  const comparable = entries.find((e) => e.differs.length === 0) ?? null
  const latestEarlier = entries.find((e) => e.differs.length > 0 && e.id !== comparable?.id) ?? null

  return (
    <div className="mt-3 rounded-md border border-slate-200">
      <div className="border-b border-slate-100 bg-slate-50 px-3 py-2">
        <p className="text-xs font-semibold text-slate-700">Scoring history</p>
        {comparable && latestEarlier ? (
          <p className="mt-0.5 text-xs text-slate-600">
            {Math.round(latestEarlier.overall)} with {differsPhrase(latestEarlier.differs)} ({fmtDay(latestEarlier.scored_at)}) →{' '}
            <span className="font-semibold text-slate-900">{Math.round(comparable.overall)}</span> with the current criteria.
          </p>
        ) : current && current.differs.length > 0 ? (
          <p className="mt-0.5 text-xs text-amber-800">
            The current score was made with {differsPhrase(current.differs)}. It is not comparable with posts scored with the
            current criteria.
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-slate-500">
            {entries.length === 1 ? 'Scored once.' : `Scored ${entries.length} times.`}
          </p>
        )}
      </div>
      <ul className="divide-y divide-slate-100">
        {entries.map((e) => {
          const ok = e.differs.length === 0
          return (
            <li key={e.id} className="px-3 py-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                    <span className="font-medium text-slate-700">{fmtDay(e.scored_at)}</span>
                    {e.is_current && (
                      <span className="rounded bg-slate-900 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-white">
                        in use
                      </span>
                    )}
                    <span className="text-slate-500" title={criteriaTooltip(e)}>
                      · {criteriaTitle(e)}
                    </span>
                  </div>
                  <p className={`mt-0.5 text-[11px] ${ok ? 'text-emerald-700' : 'text-amber-800'}`}>
                    {ok ? 'Current criteria: comparable.' : `Not comparable: ${differsPhrase(e.differs)}.`}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span className={`text-base font-semibold tabular-nums ${ok ? 'text-slate-900' : 'text-slate-400'}`}>
                    {Math.round(e.overall)}
                  </span>
                  <button
                    className="block text-[11px] text-slate-500 underline hover:text-slate-900"
                    onClick={() => setOpen(open === e.id ? null : e.id)}
                  >
                    {open === e.id ? 'less' : 'details'}
                  </button>
                </div>
              </div>
              {open === e.id && (
                <div className="mt-2 space-y-2 rounded bg-slate-50 p-2 text-xs text-slate-600">
                  {e.reason && <p className="italic">“{e.reason}”</p>}
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                    {e.scores.map((s) => (
                      <div key={s.label} className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">{s.label}</span>
                        <span className="tabular-nums">{Math.round(s.score)}</span>
                      </div>
                    ))}
                  </div>
                  {e.domain && <p className="text-slate-500">Domain: {e.domain}</p>}
                  <p className="text-slate-400">
                    {e.model ?? 'unknown model'} · {e.prompt_version ?? 'unknown instructions'}
                  </p>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
