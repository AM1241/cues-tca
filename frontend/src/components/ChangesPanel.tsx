import { useEffect, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { CHANGES, changeById, fmtChangeDate } from '../lib/changes'
import { getTip, subscribeTip, type Tip } from '../lib/changeTip'
import { usePreview } from '../lib/preview-context'

/**
 * Preview controls, for accounts with editors.preview only (0037): the switch
 * (see the new screens framed, or exactly what everyone else sees), the list of
 * changes waiting for approval with a way to each piece, and the hover
 * explanation. Renders nothing for anyone else.
 */
export function ChangesPanel() {
  const { allowed, on, setOn } = usePreview()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const pending = CHANGES.filter((c) => !c.released)
  if (!allowed) return null

  function show(route: string, key: string) {
    setOpen(false)
    navigate(route)
    // Let the screen render, then bring the piece into view and flash it.
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-change-item="${key}"]`)
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.animate([{ boxShadow: '0 0 0 0 rgba(124,58,237,0)' }, { boxShadow: '0 0 0 8px rgba(124,58,237,.35)' }, { boxShadow: '0 0 0 0 rgba(124,58,237,0)' }], {
        duration: 1200,
        iterations: 2,
      })
    }, 700)
  }

  return (
    <>
      {on && <TipOverlay />}
      <div className="fixed bottom-4 right-4 z-30 flex flex-col items-end gap-2">
        {open && (
          <div className="max-h-[75vh] w-[26rem] overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 text-sm shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">Αλλαγές προς έγκριση</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Μόνο εσείς τις βλέπετε. Οι υπόλοιποι βλέπουν τις οθόνες όπως ήταν, μέχρι να εγκρίνετε.
                </p>
              </div>
              <button className="rounded px-1.5 text-slate-400 hover:bg-slate-100" onClick={() => setOpen(false)} aria-label="Κλείσιμο">
                ✕
              </button>
            </div>

            <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2">
              <span>
                <span className="font-medium text-slate-800">Προεπισκόπηση</span>
                <span className="block text-xs text-slate-500">
                  {on ? 'Βλέπετε τις νέες οθόνες, με πλαίσια.' : 'Βλέπετε ακριβώς ό,τι βλέπουν οι άλλοι.'}
                </span>
              </span>
              <input type="checkbox" className="h-4 w-4" checked={on} onChange={(e) => setOn(e.target.checked)} />
            </label>

            {pending.length === 0 && <p className="mt-4 text-slate-500">Τίποτα δεν περιμένει έγκριση.</p>}

            {pending.map((c) => (
              <div key={c.id} className="mt-4 rounded-md border-2 border-dashed p-3" style={{ borderColor: c.color }}>
                <div className="flex items-center gap-2">
                  <span className="rounded px-1.5 py-px text-[11px] font-semibold text-white" style={{ background: c.color }}>
                    Βήμα {c.step}
                  </span>
                  <span className="font-semibold text-slate-900">{c.title}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">Έγινε {fmtChangeDate(c.date)} · περιμένει την έγκρισή σας</p>
                <p className="mt-2 text-slate-700">{c.summary}</p>

                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Τι προστέθηκε</p>
                <ul className="mt-1 space-y-1.5">
                  {Object.entries(c.items).map(([key, it]) => (
                    <li key={key} className="flex items-start justify-between gap-3">
                      <span className="text-slate-700" title={it.explain}>
                        {it.title}
                        {it.added && (
                          <span className="ml-1.5 whitespace-nowrap rounded bg-violet-100 px-1 py-px text-[10px] font-semibold text-violet-800">
                            νέο · {fmtChangeDate(it.added)}
                          </span>
                        )}
                      </span>
                      {on && (
                        <button className="shrink-0 text-xs font-medium underline" style={{ color: c.color }} onClick={() => show(it.route, `${c.id}:${key}`)}>
                          Δείξε
                        </button>
                      )}
                    </li>
                  ))}
                </ul>

                {c.behaviour.length > 0 && (
                  <>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Τι αλλάζει χωρίς να φαίνεται</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                      {c.behaviour.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-2 pr-3.5 text-sm font-medium text-slate-800 shadow-lg hover:bg-slate-50"
          title="Αλλαγές που βλέπετε μόνο εσείς, μέχρι να τις εγκρίνετε"
        >
          <span className={`h-2.5 w-2.5 rounded-full ${on ? 'bg-violet-600' : 'bg-slate-300'}`} />
          {on ? 'Προεπισκόπηση' : 'Προεπισκόπηση: κλειστή'}
          {pending.length > 0 && (
            <span className="rounded-full bg-slate-900 px-1.5 text-[11px] font-semibold text-white">{pending.length}</span>
          )}
        </button>
      </div>
    </>
  )
}

/** The hover explanation, near the pointer, after a short pause. */
function TipOverlay() {
  const tip = useSyncExternalStore(subscribeTip, getTip)
  const key = tip ? `${tip.change}:${tip.item}` : null
  const [revealed, setRevealed] = useState<string | null>(null)

  // Wait a moment on a piece before explaining it, so moving the mouse across
  // the screen does not flash tooltips; then follow the pointer.
  useEffect(() => {
    if (key === revealed) return
    const t = window.setTimeout(() => setRevealed(key), key ? 350 : 0)
    return () => window.clearTimeout(t)
  }, [key, revealed])

  if (!tip || key !== revealed) return null
  const shown: Tip = tip
  const c = changeById(shown.change)
  const it = c.items[shown.item]
  if (!it) return null
  const width = 340
  const left = Math.min(shown.x + 16, window.innerWidth - width - 12)
  const below = shown.y + 20
  const top = below + 180 > window.innerHeight ? Math.max(12, shown.y - 190) : below
  return (
    <div
      className="pointer-events-none fixed z-40 rounded-lg border bg-white p-3 text-xs leading-relaxed text-slate-700 shadow-2xl"
      style={{ left, top, width, borderColor: c.color }}
      role="tooltip"
    >
      <p className="mb-1 flex items-center gap-1.5">
        <span className="rounded px-1 py-px text-[10px] font-semibold text-white" style={{ background: c.color }}>
          Βήμα {c.step} · {fmtChangeDate(it.added ?? c.date)}
        </span>
        <span className="font-semibold text-slate-900">{it.title}</span>
      </p>
      <p>{it.explain}</p>
    </div>
  )
}
