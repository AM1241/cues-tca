import type { ReactNode } from 'react'
import { changeById, fmtChangeDate, type ChangeId } from '../lib/changes'
import { getTip, setTip } from '../lib/changeTip'
import { usePreview } from '../lib/preview-context'

/**
 * Frames one piece of an unreleased change in preview: a dashed outline in the
 * change's colour, a label with its step and date, and its explanation on
 * hover. For everyone else, and once the change is released, it renders its
 * children and nothing else.
 *
 * `inline` is for small repeated pieces (a badge on every row): outline and
 * hover only, no label, so a list of a hundred rows does not carry a hundred
 * labels.
 */
export function ChangeMark({
  change,
  item,
  inline = false,
  className = '',
  children,
}: {
  change: ChangeId
  item: string
  inline?: boolean
  className?: string
  children: ReactNode
}) {
  const { on } = usePreview()
  const c = changeById(change)
  if (!on || c.released) return <>{children}</>

  const Tag = inline ? 'span' : 'div'
  return (
    <Tag
      data-change-item={`${change}:${item}`}
      className={`relative rounded-md ${inline ? 'inline-block' : 'block'} ${className}`}
      style={{ outline: `2px dashed ${c.color}`, outlineOffset: inline ? 2 : 5 }}
      onMouseMove={(e) => {
        // The innermost mark under the pointer wins; outer marks never see it.
        e.stopPropagation()
        setTip({ change, item, x: e.clientX, y: e.clientY })
      }}
      onMouseLeave={() => {
        const t = getTip()
        if (t && t.change === change && t.item === item) setTip(null)
      }}
    >
      {!inline && (
        <span
          className="pointer-events-none absolute -top-[17px] left-2 z-[3] whitespace-nowrap rounded px-1.5 py-px text-[10px] font-semibold text-white shadow-sm"
          style={{ background: c.color }}
        >
          Βήμα {c.step} · {fmtChangeDate(c.items[item]?.added ?? c.date)}
        </span>
      )}
      {children}
    </Tag>
  )
}
