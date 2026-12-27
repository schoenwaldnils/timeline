import { useTranslations } from 'next-intl'
import { memo } from 'react'

import { useSidebarStore } from '@/hooks/useSidebarStore'
import type { SequenceEntry } from '@/utils/sequence'

import css from './Entry.module.css'
import { getAccessibleName, getEntryLabel } from './entryLabel'

export type EntryState = 'default' | 'selected' | 'related' | 'dimmed'

interface EntryProps {
  entry: SequenceEntry
  /** Position and size in px within the band. */
  left: number
  top: number
  width: number
  state: EntryState
}

export const Entry = memo(function Entry({ entry, left, top, width, state }: EntryProps) {
  const t = useTranslations()
  const setSidebar = useSidebarStore((store) => store.setSidebar)
  const { start, name, end, fadesStart, fadesEnd } = getEntryLabel(entry)

  const className = [
    css.Entry,
    css[`Entry__${entry.type}`],
    fadesStart && css.Entry__fadeStart,
    fadesEnd && css.Entry__fadeEnd,
    state !== 'default' && css[`Entry__${state}`],
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      className={className}
      style={{ left, top, width }}
      aria-current={state === 'selected' ? 'true' : undefined}
      onClick={() => setSidebar({ type: entry.type, id: entry.id })}
    >
      <span className={css.Entry_spokenLabel}>{getAccessibleName(entry, t)}</span>
      <span className={css.Entry_track} aria-hidden="true">
        <span className={css.Entry_label}>
          {start && <span className={css.Entry_year}>{start}</span>}
          <span>{name}</span>
        </span>
      </span>
      {end && (
        <span className={css.Entry_year} aria-hidden="true">
          {end}
        </span>
      )}
    </button>
  )
})
