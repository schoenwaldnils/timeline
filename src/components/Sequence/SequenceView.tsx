'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'

import { USER_SCROLL_POSITION_SEQUENCE_KEY } from '@/data/constants'
import { useSavedScrollPosition } from '@/hooks/useSavedScrollPosition'
import { useSidebarStore } from '@/hooks/useSidebarStore'
import { useStore } from '@/hooks/useStore'
import { type EntryKey, layoutSequence, type SequenceEntry, toEntryKey } from '@/utils/sequence'

import { ENTRY_GAP, getBands, getRelatedKeys } from './bands'
import { Entry, type EntryState } from './Entry'
import { createMeasure, labelStyle } from './entryLabel'
import css from './Sequence.module.css'

/** Distance in px between two consecutive starts, so a partial overlap stays visible. */
const STAGGER = 24
/** Height of an entry (24px) and the space below it. */
const ROW_HEIGHT = 28

export const SequenceView = ({ entries }: { entries: SequenceEntry[] }) => {
  const t = useTranslations('ui')
  useSavedScrollPosition(USER_SCROLL_POSITION_SEQUENCE_KEY)
  const filter = useStore((state) => state.filter)
  // The sidebar keeps its entry while it slides out, so `active` decides.
  const selectedKey = useSidebarStore(({ active, type, id }) =>
    active && type && id ? toEntryKey(type, id) : null,
  )

  // Positions come from all entries. Filtering only changes the rows, so nothing moves sideways.
  const { positions, width } = useMemo(
    () => layoutSequence(entries, { measure: createMeasure(), gap: ENTRY_GAP, stagger: STAGGER }),
    [entries],
  )
  const bands = useMemo(() => getBands(entries, positions, filter), [entries, positions, filter])
  const relatedKeys = useMemo(() => getRelatedKeys(entries), [entries])

  const related = selectedKey ? relatedKeys.get(selectedKey) : undefined
  const stateOf = (key: EntryKey): EntryState => {
    if (key === selectedKey) return 'selected'
    if (!related) return 'default'
    return related.has(key) ? 'related' : 'dimmed'
  }

  return (
    <div className={css.Sequence} style={labelStyle}>
      {bands.map(({ types, rows, items }) => (
        <div
          key={types.join()}
          className={css.Sequence_band}
          style={{ width, height: rows * ROW_HEIGHT }}
          role="group"
          aria-label={types.map((type) => t(type, { count: 2 })).join(', ')}
        >
          {items.map((item) => (
            <Entry
              key={item.entry.key}
              entry={item.entry}
              left={item.x}
              top={item.row * ROW_HEIGHT}
              width={item.width}
              state={stateOf(item.entry.key)}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
