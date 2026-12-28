import type { ResolvedRelation } from './boundaries'
import { resolveRelations } from './boundaries'
import type { Canvas } from './canvas'
import type { SequenceEntry } from './types'

type Neighbours = {
  earlier: number[]
  later: number[]
  overlapping: number[]
  /** All of them, and those whose relation could not be satisfied. */
  any: number[]
}

const findNeighbours = (entries: SequenceEntry[], relations: ResolvedRelation[]): Neighbours[] => {
  const neighbours = entries.map((): Neighbours => ({
    earlier: [],
    later: [],
    overlapping: [],
    any: [],
  }))
  relations.forEach(({ entry, target, statement }) => {
    if (statement.relation === 'while') {
      neighbours[entry].overlapping.push(target)
      neighbours[target].overlapping.push(entry)
      return
    }
    const [earlier, later] = statement.relation === 'after' ? [target, entry] : [entry, target]
    neighbours[earlier].later.push(later)
    neighbours[later].earlier.push(earlier)
  })
  resolveRelations(entries).forEach(({ entry, target }) => {
    neighbours[entry].any.push(target)
    neighbours[target].any.push(entry)
  })
  return neighbours
}

/** Places the entries without a start year, one at a time, next to those that are placed already. */
export const placeUnknownStarts = (
  canvas: Canvas,
  entries: SequenceEntry[],
  relations: ResolvedRelation[],
): void => {
  const neighbours = findNeighbours(entries, relations)
  const isPlaced = entries.map(({ start }) => start !== undefined)
  const hasKnownEnd = entries.map(({ end, ongoing }) => end !== undefined && !ongoing)

  // Everything that must not move just because another entry is placed.
  const movable = new Set<number>()
  entries.forEach((_, index) => {
    if (!isPlaced[index]) movable.add(canvas.starts[index])
    if (!hasKnownEnd[index]) movable.add(canvas.ends[index])
  })

  const placeRightmost = (entry: number): boolean =>
    canvas.constraints.placeRightmost(canvas.starts[entry], (node) => !movable.has(node))

  /** In line with the latest start that is possible. */
  const placeInLine = (entry: number, others: number[]): boolean =>
    others
      .filter((other) => isPlaced[other])
      .sort((a, b) => canvas.startPosition(b) - canvas.startPosition(a))
      .some((other) => canvas.add(canvas.starts[other], canvas.starts[entry], 0)) ||
    placeRightmost(entry)

  // The first rule that applies to any entry decides who is next.
  const rules: { applies: (entry: number) => boolean; place: (entry: number) => void }[] = [
    {
      // Directly right of what it comes after, where the constraints already hold it.
      applies: (entry) =>
        neighbours[entry].earlier.some((other) => isPlaced[other] || hasKnownEnd[other]),
      place: () => undefined,
    },
    {
      applies: (entry) => neighbours[entry].overlapping.some((other) => isPlaced[other]),
      place: (entry) => placeInLine(entry, neighbours[entry].overlapping),
    },
    {
      // As close as possible to its own end, or to what it comes before.
      applies: (entry) =>
        hasKnownEnd[entry] || neighbours[entry].later.some((other) => isPlaced[other]),
      place: placeRightmost,
    },
    {
      // Only connected through a relation that cannot be satisfied.
      applies: (entry) => neighbours[entry].any.some((other) => isPlaced[other]),
      place: (entry) => placeInLine(entry, neighbours[entry].any),
    },
  ]

  const waiting = new Set(entries.flatMap((_, index) => (isPlaced[index] ? [] : index)))
  const placeNext = (): boolean =>
    rules.some(({ applies, place }) => {
      const next = [...waiting].find(applies)
      if (next === undefined) return false
      place(next)
      isPlaced[next] = true
      movable.delete(canvas.starts[next])
      return waiting.delete(next)
    })
  while (placeNext());
}
