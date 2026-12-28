import type { RelationStatement, SequenceEntry, YearRange } from './types'

/**
 * Order is checked on boundaries, not on entries: the entry at index `i` has a start and an end,
 * numbered `2i` and `2i + 1`.
 */
export type Boundary = number

export const startOf = (index: number): Boundary => index * 2
export const endOf = (index: number): Boundary => index * 2 + 1
export const entryOf = (boundary: Boundary): number => Math.floor(boundary / 2)

/** `from` is not later than `to`. */
export type Order = { from: Boundary; to: Boundary }

/** A relation whose target exists, with the list indexes of both entries. */
export type ResolvedRelation = {
  entry: number
  target: number
  statement: RelationStatement
}

export const resolveRelations = (entries: SequenceEntry[]): ResolvedRelation[] => {
  const indexes = new Map(entries.map(({ key }, index) => [key, index]))

  return entries.flatMap(({ key, relations }, entry) =>
    relations.flatMap(({ relation, target }) => {
      const targetIndex = target === null ? undefined : indexes.get(target)
      if (target === null || targetIndex === undefined) return []
      return [{ entry, target: targetIndex, statement: { entry: key, relation, target } }]
    }),
  )
}

export const ordersOf = ({ entry, target, statement }: ResolvedRelation): Order[] => {
  if (statement.relation === 'after') return [{ from: endOf(target), to: startOf(entry) }]
  if (statement.relation === 'before') return [{ from: endOf(entry), to: startOf(target) }]
  // Every entry overlaps itself, so "while itself" says nothing.
  if (entry === target) return []
  return [
    { from: startOf(entry), to: endOf(target) },
    { from: startOf(target), to: endOf(entry) },
  ]
}

/** Later than every real year, but earlier than the end of an ongoing entry. */
const LAST_YEAR = Number.MAX_VALUE

const normalize = ({ min, max }: YearRange): YearRange =>
  min <= max ? { min, max } : { min: max, max: min }

/** The years a start can lie in. Every start is finite, so none can follow an ongoing entry. */
export const startRangeOf = ({ start }: SequenceEntry): YearRange =>
  start ? normalize(start) : { min: -Infinity, max: LAST_YEAR }

/** The years an end can lie in. An unknown end may also mean that the entry never ended. */
export const endRangeOf = ({ end, ongoing }: SequenceEntry): YearRange => {
  if (ongoing) return { min: Infinity, max: Infinity }
  return end ? normalize(end) : { min: -Infinity, max: Infinity }
}

/**
 * An event happens in a single year, so its start and end share one node when years are compared.
 * Only years do: within that year, one entry can still end and the next one start during the event.
 */
export const yearNodesOf = (entries: SequenceEntry[]): Boundary[] =>
  entries.flatMap(({ type }, index) => [
    startOf(index),
    type === 'event' ? startOf(index) : endOf(index),
  ])

/** Earliest and latest possible year per boundary, without looking at relations. */
export const rangesOf = (entries: SequenceEntry[]): YearRange[] =>
  entries.flatMap((entry) => {
    const start = startRangeOf(entry)
    const end = endRangeOf(entry)
    if (entry.type !== 'event') return [start, end]
    const shared = { min: Math.max(start.min, end.min), max: Math.min(start.max, end.max) }
    return [shared, shared]
  })
