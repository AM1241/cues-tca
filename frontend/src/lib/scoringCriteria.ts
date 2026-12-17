/**
 * Scoring criteria: which themes (with their descriptions), domain, model and
 * instructions a score was made with, and whether it can be compared with the
 * criteria in force now. Asked for by the operator on 2026-12-17, after
 * Gabriele reported that theme changes did not affect the rating. The database
 * side is 0036_scoring_criteria.sql; this module only reads and calls it.
 *
 * Words used on screen: "Scoring criteria", "current criteria", "earlier
 * criteria". Never "set 1": a set of criteria is shown by its own themes, or by
 * the name an editor gave it.
 */
import { supabase } from './supabase'
import { periodBounds, type Period } from './journey'

export type CriteriaTheme = { label: string; description?: string }

/** What differs between a score's criteria and the current ones. */
export type Differs = 'themes' | 'domain' | 'engine'

export type CurrentCriteria = {
  editorial_key: string
  themes: CriteriaTheme[]
  domain: string | null
  threshold: number
  prompt_version: string
  model: string | null
  name: string | null
  /** When scoring started using these criteria; null until the first sync. */
  since: string | null
  /** False when Settings changed and scoring has not switched yet. */
  applied: boolean
}

export type PostCriteriaState = 'current' | 'earlier' | 'unscored'

export type PeriodStatus = {
  criteria: CurrentCriteria
  posts: { id: string; state: PostCriteriaState; differs: Differs[]; scored_at: string | null; queued: boolean }[]
  counts: { total: number; current: number; earlier: number; unscored: number; queued: number }
}

export type ScoreHistoryEntry = {
  id: string
  scored_at: string
  overall: number
  reason: string | null
  scores: { label: string; score: number }[]
  themes: CriteriaTheme[]
  domain: string | null
  model: string | null
  prompt_version: string | null
  editorial_key: string
  name: string | null
  is_current: boolean
  differs: Differs[]
}

export type CriteriaHistoryEntry = {
  editorial_key: string
  themes: CriteriaTheme[]
  domain: string | null
  name: string | null
  first_scored: string | null
  last_scored: string | null
  scores: number
  posts_scored: number
  posts_current: number
  is_current: boolean
  can_restore: boolean
}

export type CriteriaPreview =
  | { changes: false; editorial_key: string }
  | {
      changes: true
      editorial_key: string
      name: string | null
      posts_current: number
      posts_current_last_30_days: number
      posts_restorable: number
    }

export type SyncResult = { request_id: string; rotated: boolean; restored: number; editorial_key: string }

// -----------------------------------------------------------------------------
// Calls
// -----------------------------------------------------------------------------

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  // The generated types know every one of these functions; the cast keeps this
  // helper generic.
  const { data, error } = await (supabase.rpc as unknown as (
    n: string,
    a?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>)(name, args)
  if (error) throw new Error(error.message)
  return data as T
}

export function loadPeriodStatus(period: Period): Promise<PeriodStatus> {
  const { from, to } = periodBounds(period)
  return rpc<PeriodStatus>('scoring_status_for_period', { p_from: from, p_to: to })
}

export function loadCurrentCriteria(): Promise<CurrentCriteria> {
  return rpc<CurrentCriteria>('current_scoring_criteria')
}

export function loadPostScoringHistory(rawPostId: string): Promise<ScoreHistoryEntry[]> {
  return rpc<ScoreHistoryEntry[]>('post_scoring_history', { p_raw_post_id: rawPostId })
}

export function loadCriteriaHistory(): Promise<CriteriaHistoryEntry[]> {
  return rpc<CriteriaHistoryEntry[]>('scoring_criteria_history')
}

export function previewCriteria(themes: CriteriaTheme[], domain: string): Promise<CriteriaPreview> {
  return rpc<CriteriaPreview>('preview_scoring_criteria', { p_themes: themes, p_domain: domain })
}

export function syncCriteria(): Promise<SyncResult> {
  return rpc<SyncResult>('sync_scoring_criteria')
}

export function restoreCriteria(editorialKey: string): Promise<SyncResult> {
  return rpc<SyncResult>('restore_scoring_criteria', { p_editorial_key: editorialKey })
}

export function setCriteriaName(editorialKey: string, name: string): Promise<void> {
  return rpc<void>('set_scoring_criteria_name', { p_editorial_key: editorialKey, p_name: name })
}

export function rescorePeriod(
  period: Period,
): Promise<{ request_id: string; enqueued: number; restored: number; config_rotated: boolean }> {
  const { from, to } = periodBounds(period)
  return rpc('rescore_scoring_period', { p_from: from, p_to: to })
}

// -----------------------------------------------------------------------------
// Words
// -----------------------------------------------------------------------------

/** "soil · regenerative", or "sustainability, innovation +4 more" when long. */
export function themesTitle(themes: CriteriaTheme[], max = 3): string {
  const labels = themes.map((t) => t.label)
  if (labels.length === 0) return 'no themes'
  if (labels.length <= max) return labels.join(' · ')
  return `${labels.slice(0, max - 1).join(', ')} +${labels.length - (max - 1)} more`
}

/** The editor's name for a set of criteria if there is one, else its themes. */
export function criteriaTitle(c: { name: string | null; themes: CriteriaTheme[] }, max = 3): string {
  return c.name?.trim() || themesTitle(c.themes, max)
}

/** Why a score cannot be compared with the current ones, in one phrase. */
export function differsPhrase(differs: Differs[]): string {
  const parts: string[] = []
  if (differs.includes('themes')) parts.push('different themes')
  if (differs.includes('domain')) parts.push('a different domain')
  if (differs.includes('engine')) parts.push(differs.length === 1 ? 'the same themes, but an earlier AI model or instructions' : 'an earlier AI model or instructions')
  if (parts.length === 0) return 'the current criteria'
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

/** One line for a tooltip: what this set of criteria contains. */
export function criteriaTooltip(c: { themes: CriteriaTheme[]; domain: string | null }): string {
  const themes = c.themes.map((t) => (t.description ? `${t.label}: ${t.description}` : t.label)).join('\n')
  return `${themes}${c.domain ? `\n\nDomain: ${c.domain}` : ''}`
}
