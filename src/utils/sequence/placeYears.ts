import { endOf, entryOf, ordersOf, startOf } from './boundaries'
import type { Canvas } from './canvas'
import type { SequenceEntry } from './types'
import type { YearOrder } from './yearOrder'

/** The entries that start and those that end in one year. */
type YearGroup = { starts: number[]; ends: number[] }

/** Known starts and ends by year, earliest first. */
export const groupByYear = (entries: SequenceEntry[], { years }: YearOrder): YearGroup[] => {
  const groups = new Map<number, YearGroup>()
  const groupOf = (year: number): YearGroup => {
    const group = groups.get(year) ?? { starts: [], ends: [] }
    groups.set(year, group)
    return group
  }
  entries.forEach(({ start, end, ongoing }, index) => {
    if (start) groupOf(years[startOf(index)]).starts.push(index)
    if (end && !ongoing) groupOf(years[endOf(index)]).ends.push(index)
  })
  return [...groups].sort(([a], [b]) => a - b).map(([, group]) => group)
}

/**
 * Keeps different years in order. Instead of comparing all pairs, each year has two points that lie
 * right of every start and every end so far, and the next year only refers to those.
 */
export const separateYears = (canvas: Canvas, groups: YearGroup[]): void => {
  const { gap, stagger } = canvas.options
  let lastStart = canvas.createPoint()
  let lastEnd = canvas.createPoint()

  groups.forEach(({ starts, ends }) => {
    const nextStart = canvas.createPoint()
    const nextEnd = canvas.createPoint()
    canvas.add(lastStart, nextStart, 0)
    canvas.add(lastEnd, nextEnd, 0)
    starts.forEach((entry) => {
      canvas.add(lastStart, canvas.starts[entry], stagger)
      canvas.add(lastEnd, canvas.starts[entry], gap)
      canvas.add(canvas.starts[entry], nextStart, 0)
    })
    ends.forEach((entry) => {
      canvas.add(lastStart, canvas.ends[entry], stagger)
      canvas.add(lastEnd, canvas.ends[entry], gap)
      canvas.add(canvas.ends[entry], nextEnd, 0)
    })
    lastStart = nextStart
    lastEnd = nextEnd
  })
}

/** Entries that a relation puts after something else that ended in their own start year. */
const findPostponed = (entries: SequenceEntry[], { relations, years }: YearOrder): Set<number> => {
  const postponed = new Set<number>()
  relations.forEach((relation) => {
    if (relation.statement.relation === 'while') return
    ordersOf(relation).forEach(({ from, to }) => {
      if (years[from] === years[to]) postponed.add(entryOf(to))
    })
  })
  // An event does not stretch for this, so it has to move along with a postponed entry it overlaps.
  relations.forEach(({ entry, target, statement }) => {
    if (statement.relation !== 'while') return
    if (years[startOf(entry)] !== years[startOf(target)]) return
    if (postponed.has(target) && entries[entry].type === 'event') postponed.add(entry)
    else if (postponed.has(entry) && entries[target].type === 'event') postponed.add(target)
  })
  return postponed
}

/**
 * Entries that share a year overlap, start in line and end in line. Relations come first, so
 * whatever they rule out is skipped by the canvas. Overlaps win over the alignment, because a
 * missing overlap would claim an order that nobody stated.
 */
export const alignSharedYears = (
  canvas: Canvas,
  groups: YearGroup[],
  entries: SequenceEntry[],
  order: YearOrder,
): void => {
  const postponed = findPostponed(entries, order)

  groups.forEach(({ starts, ends }) => {
    const sharedStart = canvas.createPoint()
    const sharedEnd = canvas.createPoint()

    starts
      .filter((entry) => !postponed.has(entry))
      .forEach((entry) => canvas.add(canvas.starts[entry], sharedStart, 0))
    ends.forEach((entry) => {
      canvas.add(sharedStart, canvas.ends[entry], canvas.options.stagger)
    })
    starts
      .filter((entry) => postponed.has(entry))
      .forEach((entry) =>
        ends.forEach((other) => other !== entry && canvas.addStartWithin(entry, other)),
      )
    starts.forEach((entry) => canvas.add(sharedStart, canvas.starts[entry], 0))

    const stretchable = ends.filter((entry) => entries[entry].type !== 'event')
    stretchable.forEach((entry) => canvas.add(canvas.ends[entry], sharedEnd, 0))
    stretchable.forEach((entry) => canvas.add(sharedEnd, canvas.ends[entry], 0))
  })
}
