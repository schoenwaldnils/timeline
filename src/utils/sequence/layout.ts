import { endRangeOf, startRangeOf } from './boundaries'
import { Canvas } from './canvas'
import { findConnectedKeys } from './connected'
import { placeUnknownStarts } from './placeUnknownStarts'
import { alignSharedYears, groupByYear, separateYears } from './placeYears'
import type {
  EntryKey,
  SequenceEntry,
  SequenceLayout,
  SequenceLayoutOptions,
  SequencePosition,
} from './types'
import { resolveYearOrder } from './yearOrder'

/** An end before the start is a data error. The end counts as unknown then. */
const dropImpossibleEnd = (entry: SequenceEntry): SequenceEntry =>
  startRangeOf(entry).min > endRangeOf(entry).max ? { ...entry, end: undefined } : entry

/** Moves the first entry to 0 and lets ongoing entries reach the right end. */
const readPositions = (canvas: Canvas, entries: SequenceEntry[]): SequenceLayout => {
  const offset = Math.min(...entries.map((_, index) => canvas.startPosition(index)))
  const starts = entries.map((_, index) => canvas.startPosition(index) - offset)
  const ends = entries.map((_, index) => canvas.endPosition(index) - offset)

  const lastEnd = Math.max(0, ...ends.filter((_, index) => !entries[index].ongoing))
  const ongoingEnds = entries.flatMap(({ ongoing }, index) =>
    ongoing ? starts[index] + canvas.widths[index] : [],
  )
  const width = ongoingEnds.length
    ? Math.max(lastEnd + canvas.options.gap, ...ongoingEnds)
    : lastEnd

  const widthOf = ({ ongoing }: SequenceEntry, index: number): number =>
    (ongoing ? width : ends[index]) - starts[index]
  const positions = new Map(
    entries.map((entry, index): [EntryKey, SequencePosition] => [
      entry.key,
      { x: starts[index], width: widthOf(entry, index) },
    ]),
  )
  return { positions, width }
}

/** Horizontal position of every connected entry. Only the order counts, never the distance. */
export const layoutSequence = (
  allEntries: SequenceEntry[],
  options: SequenceLayoutOptions,
): SequenceLayout => {
  const connected = findConnectedKeys(allEntries)
  const entries = allEntries.filter(({ key }) => connected.has(key)).map(dropImpossibleEnd)
  if (!entries.length) return { positions: new Map(), width: 0 }

  const order = resolveYearOrder(entries)
  const years = groupByYear(entries, order)
  const canvas = new Canvas(entries, options)

  // The canvas refuses what contradicts earlier constraints, so this order is the priority.
  separateYears(canvas, years)
  const relations = order.relations.filter((relation) => canvas.addRelation(relation))
  // An event stretches only if it overlaps several entries that follow each other within its year.
  entries.forEach(({ type }, index) => type === 'event' && canvas.limitWidth(index))
  alignSharedYears(canvas, years, entries, { ...order, relations })

  canvas.constraints.anchor(
    years.flatMap(({ starts, ends }) => [
      ...starts.map((entry) => canvas.starts[entry]),
      ...ends.map((entry) => canvas.ends[entry]),
    ]),
  )
  placeUnknownStarts(canvas, entries, relations)

  return readPositions(canvas, entries)
}

/** Rounding must not push an entry that is exactly `gap` away into another row. */
const TOLERANCE = 0.001

/** Puts every entry in the first free row, from left to right. */
export const assignRows = (
  items: (SequencePosition & { key: EntryKey })[],
  gap: number,
): { rows: Map<EntryKey, number>; count: number } => {
  const rows = new Map<EntryKey, number>()
  const rowEnds: number[] = []

  const sorted = [...items].sort(
    (a, b) => a.x - b.x || b.width - a.width || (a.key < b.key ? -1 : 1),
  )
  sorted.forEach(({ key, x, width }) => {
    const free = rowEnds.findIndex((end) => x >= end + gap - TOLERANCE)
    const row = free === -1 ? rowEnds.length : free
    rowEnds[row] = x + width
    rows.set(key, row)
  })
  return { rows, count: rowEnds.length }
}
