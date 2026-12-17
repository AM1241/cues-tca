import { createContext, useContext } from 'react'
import { changeById, type ChangeId } from './changes'

/**
 * Preview mode (0037): accounts with editors.preview = true can see changes
 * that are not released yet (lib/changes.ts), framed and explained, and switch
 * them off to see exactly what everyone else sees.
 */
export type PreviewState = {
  /** This account may preview (editors.preview). */
  allowed: boolean
  /** Its switch is on: unreleased changes are shown, and framed. */
  on: boolean
  setOn: (on: boolean) => void
}

export const PreviewContext = createContext<PreviewState>({ allowed: false, on: false, setOn: () => {} })

export function usePreview(): PreviewState {
  return useContext(PreviewContext)
}

/** Whether a change's behaviour applies for this viewer: released, or previewed. */
export function useChange(id: ChangeId): boolean {
  const { on } = usePreview()
  return changeById(id).released || on
}
