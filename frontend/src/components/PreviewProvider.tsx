import { useState, type ReactNode } from 'react'
import { PreviewContext } from '../lib/preview-context'

const KEY = 'cues.preview'

// The switch is a per-viewer convenience, so browser storage is enough. On by
// default for an account allowed to preview; guarded because storage can be
// unavailable.
function readSwitch(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function PreviewProvider({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  const [switchOn, setSwitchOn] = useState(readSwitch)
  const setOn = (v: boolean) => {
    try {
      localStorage.setItem(KEY, v ? 'on' : 'off')
    } catch {
      // storage unavailable — the choice holds for this visit only
    }
    setSwitchOn(v)
  }
  return <PreviewContext.Provider value={{ allowed, on: allowed && switchOn, setOn }}>{children}</PreviewContext.Provider>
}
