/**
 * The one hover explanation shown at a time in preview (ChangeMark sets it,
 * ChangeTipOverlay draws it). A tiny store instead of state in each mark, so
 * nested marks never show two tooltips and the tooltip is never clipped by a
 * scrolling or rounded parent.
 */
import type { ChangeId } from './changes'

export type Tip = { change: ChangeId; item: string; x: number; y: number }

let current: Tip | null = null
const listeners = new Set<() => void>()

export function setTip(t: Tip | null) {
  current = t
  listeners.forEach((l) => l())
}

export function getTip(): Tip | null {
  return current
}

export function subscribeTip(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
