import type { Boundary, Order, ResolvedRelation } from './boundaries'
import { endOf, ordersOf, rangesOf, resolveRelations, startOf, yearNodesOf } from './boundaries'
import type { SequenceEntry, YearRange } from './types'

export type YearOrder = {
  /** The relations that agree with the known years and with each other. */
  relations: ResolvedRelation[]
  /**
   * One year per boundary that agrees with those relations. A boundary without a year of its own
   * takes the latest year before it, or -Infinity.
   */
  years: number[]
}

/** The orders accepted so far, with the years each boundary can still lie in. */
class AcceptedOrders {
  private readonly ranges: YearRange[]
  /** Which boundary holds the year of each boundary. Both sides of an event share one. */
  private readonly nodes: Boundary[]
  /** Used for circles, where the start and end of an event are apart. */
  private readonly following: Boundary[][]
  /** Used for years. */
  private readonly before: Boundary[][]
  private readonly after: Boundary[][]

  constructor(entries: SequenceEntry[]) {
    this.ranges = rangesOf(entries).map((range) => ({ ...range }))
    this.nodes = yearNodesOf(entries)
    this.following = this.ranges.map(() => [])
    this.before = this.ranges.map(() => [])
    this.after = this.ranges.map(() => [])
    entries.forEach((_, index) => this.add({ from: startOf(index), to: endOf(index) }))
  }

  allows({ from, to }: Order): boolean {
    const isPossible = this.ranges[this.nodes[from]].min <= this.ranges[this.nodes[to]].max
    return isPossible && !this.isReachable(to, from)
  }

  add({ from, to }: Order): void {
    this.following[from].push(to)
    const [earlier, later] = [this.nodes[from], this.nodes[to]]
    this.after[earlier].push(later)
    this.before[later].push(earlier)
    this.raiseEarliest(later, this.ranges[earlier].min)
    this.lowerLatest(earlier, this.ranges[later].max)
  }

  /** The middle of each range, as far as the accepted orders leave room for it. */
  chooseYears(middles: (number | undefined)[]): number[] {
    const years = middles.map((middle, boundary) => {
      const { min, max } = this.ranges[boundary]
      return middle === undefined ? -Infinity : Math.min(Math.max(middle, min), max)
    })
    // Entries can surround an event in a loop, which is fine as long as all share its year. So this
    // repeats until nothing changes instead of following the order once.
    const queue = [...years.keys()]
    for (const boundary of queue) {
      this.after[boundary].forEach((next) => {
        if (years[next] >= years[boundary]) return
        years[next] = years[boundary]
        queue.push(next)
      })
    }
    return this.nodes.map((node) => years[node])
  }

  private isReachable(origin: Boundary, goal: Boundary): boolean {
    const seen = new Set([origin])
    // A set can grow while it is iterated.
    for (const boundary of seen) {
      if (boundary === goal) return true
      this.following[boundary].forEach((next) => seen.add(next))
    }
    return false
  }

  private raiseEarliest(node: Boundary, year: number): void {
    if (this.ranges[node].min >= year) return
    this.ranges[node].min = year
    this.after[node].forEach((next) => this.raiseEarliest(next, year))
  }

  private lowerLatest(node: Boundary, year: number): void {
    if (this.ranges[node].max <= year) return
    this.ranges[node].max = year
    this.before[node].forEach((next) => this.lowerLatest(next, year))
  }
}

const middleOf = (range?: YearRange): number | undefined => range && (range.min + range.max) / 2

/**
 * Years that do not overlap come first, then relations, then the middle of a range. A relation that
 * contradicts the years or an earlier relation is left out.
 */
export const resolveYearOrder = (entries: SequenceEntry[]): YearOrder => {
  const orders = new AcceptedOrders(entries)

  const relations = resolveRelations(entries).filter((relation) => {
    const stated = ordersOf(relation)
    // The orders of a "while" never rule each other out, so each can be checked on its own.
    if (!stated.every((order) => orders.allows(order))) return false
    stated.forEach((order) => orders.add(order))
    return true
  })

  const middles = entries.flatMap(({ start, end, ongoing }) => [
    middleOf(start),
    ongoing ? undefined : middleOf(end),
  ])
  return { relations, years: orders.chooseYears(middles) }
}
