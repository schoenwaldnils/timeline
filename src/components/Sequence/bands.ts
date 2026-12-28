import type { Store } from '@/hooks/useStore'
import {
  assignRows,
  type EntryKey,
  type EntryType,
  type SequenceEntry,
  type SequenceLayout,
} from '@/utils/sequence'

/**
 * Space in px between two entries in a row. The layout uses the same value, so an entry that comes
 * directly after another one fits into its row.
 */
export const ENTRY_GAP = 8

const bandTypes: EntryType[][] = [['time'], ['event', 'person']]

export type PlacedEntry = { entry: SequenceEntry; x: number; width: number; row: number }
export type Band = { types: EntryType[]; rows: number; items: PlacedEntry[] }

/** The bands from top to bottom, each with its visible entries from left to right. */
export const getBands = (
  entries: SequenceEntry[],
  positions: SequenceLayout['positions'],
  { showPersons, showTimes, showEvents }: Store['filter'],
): Band[] => {
  const isShown: Record<EntryType, boolean> = {
    person: showPersons,
    time: showTimes,
    event: showEvents,
  }

  return bandTypes
    .map((bandType): Band => {
      const types = bandType.filter((type) => isShown[type])
      const placed = entries.flatMap((entry) => {
        const position = positions.get(entry.key)
        return position && types.includes(entry.type) ? [{ entry, ...position }] : []
      })
      const { rows, count } = assignRows(
        placed.map(({ entry, x, width }) => ({ key: entry.key, x, width })),
        ENTRY_GAP,
      )
      const items = placed
        .map((item) => ({ ...item, row: rows.get(item.entry.key) ?? 0 }))
        .sort((a, b) => a.x - b.x || a.row - b.row)

      return { types, rows: count, items }
    })
    .filter(({ items }) => items.length > 0)
}

/** The entries each entry is related to, no matter which of the two holds the relation. */
export const getRelatedKeys = (entries: SequenceEntry[]): Map<EntryKey, Set<EntryKey>> => {
  const known = new Set(entries.map(({ key }) => key))
  const related = new Map<EntryKey, Set<EntryKey>>()
  const link = (from: EntryKey, to: EntryKey) =>
    related.set(from, (related.get(from) ?? new Set<EntryKey>()).add(to))

  entries.forEach(({ key, relations }) =>
    relations.forEach(({ target }) => {
      if (!target || !known.has(target)) return
      link(key, target)
      link(target, key)
    }),
  )

  return related
}
