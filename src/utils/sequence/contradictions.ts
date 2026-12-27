import type { Boundary, Order } from './boundaries'
import {
  endOf,
  entryOf,
  ordersOf,
  rangesOf,
  resolveRelations,
  startOf,
  yearNodesOf,
} from './boundaries'
import type { Contradiction, EntryKey, RelationStatement, SequenceEntry, YearRange } from './types'
import { resolveYearOrder } from './yearOrder'

/** An order between two boundaries. Without a statement it is an entry's own start and end. */
type Link = Order & { statement?: RelationStatement }

/** The links by the boundary they lead to and from. */
type Graph = { outgoing: Link[][]; incoming: Link[][] }

type Relations = {
  entries: SequenceEntry[]
  ranges: YearRange[]
  /** Keeps the start and end of each event apart. Used to find circles. */
  order: Graph
  /** Treats the start and end of an event as one. Used to compare years. */
  years: Graph
  /** Each link that comes from a relation, as it appears in both graphs. */
  stated: { inOrder: Link; inYears: Link; statement: RelationStatement }[]
}

/** A boundary found by a search, with the link that led to it. */
type Visit = { boundary: Boundary; relations: number; via?: Link; previous?: Visit }

type Chain = { links: Link[]; relations: number }

const buildGraph = (size: number, links: Link[]): Graph => {
  const outgoing = Array.from({ length: size }, (): Link[] => [])
  const incoming = Array.from({ length: size }, (): Link[] => [])
  links.forEach((link) => {
    outgoing[link.from].push(link)
    incoming[link.to].push(link)
  })
  return { outgoing, incoming }
}

const readRelations = (entries: SequenceEntry[]): Relations => {
  const nodes = yearNodesOf(entries)
  const toYears = (link: Link): Link => ({ ...link, from: nodes[link.from], to: nodes[link.to] })

  const own: Link[] = entries.map((_, index) => ({ from: startOf(index), to: endOf(index) }))
  const stated = resolveRelations(entries).flatMap((relation) =>
    ordersOf(relation).map((order) => {
      const inOrder = { ...order, statement: relation.statement }
      return { inOrder, inYears: toYears(inOrder), statement: relation.statement }
    }),
  )
  return {
    entries,
    ranges: rangesOf(entries),
    order: buildGraph(nodes.length, [...own, ...stated.map(({ inOrder }) => inOrder)]),
    years: buildGraph(nodes.length, [
      ...own.map(toYears).filter(({ from, to }) => from !== to),
      ...stated.map(({ inYears }) => inYears),
    ]),
    stated,
  }
}

/**
 * Every boundary reachable from `origin`, those with the fewest relations in between first. An
 * entry's own start and end cost nothing, which keeps the explanation short.
 */
const visitAll = (
  origin: Boundary,
  links: Link[][],
  side: 'from' | 'to',
  blocked: Boundary[] = [],
): Visit[] => {
  const seen = new Set(blocked)
  const visits: Visit[] = []
  let current: Visit[] = [{ boundary: origin, relations: 0 }]

  while (current.length) {
    const next: Visit[] = []
    // `current` grows while it is iterated.
    for (const visit of current) {
      if (seen.has(visit.boundary)) continue
      seen.add(visit.boundary)
      visits.push(visit)
      links[visit.boundary].forEach((via) => {
        const relations = visit.relations + (via.statement ? 1 : 0)
        const found = { boundary: via[side], relations, via, previous: visit }
        ;(via.statement ? next : current).push(found)
      })
    }
    current = next
  }
  return visits
}

/** The links from the found boundary back to the origin of the search. */
const trace = (visit: Visit): Link[] => {
  const links: Link[] = []
  for (let step: Visit | undefined = visit; step?.via; step = step.previous) links.push(step.via)
  return links
}

/** Drops each visit whose year is no worse than one that is at least as close. */
const keepRecords = (visits: Visit[], isWorse: (a: Boundary, b: Boundary) => boolean): Visit[] => {
  const records: Visit[] = []
  visits.forEach((visit) => {
    const last = records.at(-1)
    if (!last || isWorse(visit.boundary, last.boundary)) records.push(visit)
  })
  return records
}

/** The shortest way back from the end of the link to its start. */
const findCircle = ({ outgoing }: Graph, link: Link): Chain | null => {
  // Links from a start always lead to an end, and only "before" and "after" lead back to a start.
  // So every circle contains one of them, as the definition of a contradiction demands.
  const back = visitAll(link.to, outgoing, 'to').find(({ boundary }) => boundary === link.from)
  return back ? { links: [link, ...trace(back).reverse()], relations: back.relations + 1 } : null
}

/** Whether the chain falls apart without any one of its relations, so it holds nothing needless. */
const isMinimal = ({ entries }: Relations, { links }: Chain): boolean => {
  const statements = [...new Set(links.flatMap(({ statement }) => statement ?? []))]
  const passed = new Set(links.flatMap(({ from, to }) => [entryOf(from), entryOf(to)]))

  return statements.every((dropped) => {
    const others = statements.filter((statement) => statement !== dropped)
    const remaining = [...passed].map((index) => ({
      ...entries[index],
      relations: others.filter(({ entry }) => entry === entries[index].key),
    }))
    return resolveYearOrder(remaining).relations.length === others.length
  })
}

/** The shortest minimal path through the link from a year to an earlier one. */
const findYearPath = (relations: Relations, link: Link): Chain | null => {
  const { ranges, years } = relations
  const isBackwards = (first: Visit, last: Visit): boolean =>
    ranges[first.boundary].min > ranges[last.boundary].max
  const join = (first: Visit, last: Visit): Chain => ({
    links: [...trace(first), link, ...trace(last).reverse()],
    relations: first.relations + 1 + last.relations,
  })
  const shortestOf = (chains: Chain[]): Chain | null =>
    chains.sort((a, b) => a.relations - b.relations).find((chain) => isMinimal(relations, chain)) ??
    null

  const earlier = visitAll(link.from, years.incoming, 'from')
  const later = visitAll(link.to, years.outgoing, 'to')
  const latestStarts = keepRecords(earlier, (a, b) => ranges[a].min > ranges[b].min)
  const earliestEnds = keepRecords(later, (a, b) => ranges[a].max < ranges[b].max)
  const paths = latestStarts.flatMap((first) =>
    earliestEnds.filter((last) => isBackwards(first, last)).map((last) => join(first, last)),
  )
  const shortest = shortestOf(paths)
  if (shortest || !paths.length) return shortest

  // The most extreme years contradict each other without this link. It can still take part in a
  // different contradiction, so this looks at all years, on paths that do not cross themselves.
  return shortestOf(
    earlier.flatMap((first) => {
      const passed = [link.from, ...trace(first).map(({ from }) => from)]
      if (passed.includes(link.to)) return []
      return visitAll(link.to, years.outgoing, 'to', passed)
        .filter((last) => isBackwards(first, last))
        .map((last) => join(first, last))
    }),
  )
}

/** The shortest circle, or path between two years in the wrong order, that needs the link. */
const findChainThrough = (
  relations: Relations,
  { inOrder, inYears }: Relations['stated'][number],
): Chain | null => {
  const shortestCircle = findCircle(relations.order, inOrder)
  const circle = shortestCircle && isMinimal(relations, shortestCircle) ? shortestCircle : null
  const path = findYearPath(relations, inYears)
  if (!circle || !path) return circle ?? path
  return path.relations < circle.relations ? path : circle
}

const toContradiction = ({ entries }: Relations, { links }: Chain): Contradiction => {
  const boundaries = links.flatMap(({ from, to }) => [from, to])
  return {
    entries: [...new Set(boundaries.map((boundary) => entries[entryOf(boundary)].key))],
    relations: [...new Set(links.flatMap(({ statement }) => statement ?? []))],
  }
}

/** The contradiction the given entry takes part in, or `null`. */
export const findContradictionOf = (
  entries: SequenceEntry[],
  key: EntryKey,
): Contradiction | null => {
  const relations = readRelations(entries)
  // A contradiction needs a relation, so it can only pass an entry through one of its relations.
  const chains = relations.stated
    .filter(({ statement }) => statement.entry === key || statement.target === key)
    .flatMap((link) => findChainThrough(relations, link) ?? [])
  if (!chains.length) return null

  const shortest = chains.reduce((best, chain) => (chain.relations < best.relations ? chain : best))
  return toContradiction(relations, shortest)
}

/**
 * All contradictions, each set of entries once, and only with entries they cannot do without. If
 * several are entangled, one may only show up after another is solved. Without any contradiction
 * before a change, none that the change causes is missed.
 */
export const findContradictions = (entries: SequenceEntry[]): Contradiction[] => {
  const relations = readRelations(entries)
  const found = new Map<string, Contradiction>()

  relations.stated.forEach((link) => {
    const chain = findChainThrough(relations, link)
    if (!chain) return
    const contradiction = toContradiction(relations, chain)
    const id = JSON.stringify([...contradiction.entries].sort())
    if (!found.has(id)) found.set(id, contradiction)
  })
  return [...found.values()]
}
