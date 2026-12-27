import { describe, expect, it } from 'vitest'

import type { SequenceEntry, SequenceLayoutOptions, YearRange } from '@/utils/sequence'
import {
  assignRows,
  findConnectedKeys,
  findContradictionOf,
  findContradictions,
  layoutSequence,
} from '@/utils/sequence'

const RUNS = 1500

/** Small seeded generator (mulberry32), so a failing run can be repeated. */
const createRandom = (seed: number) => {
  let state = seed
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  const below = (limit: number): number => Math.floor(next() * limit)
  return { next, below, chance: (share: number): boolean => next() < share }
}
type Random = ReturnType<typeof createRandom>

const options: SequenceLayoutOptions = {
  measure: ({ id }) => 40 + ((Number(id) * 37) % 90),
  gap: 6,
  stagger: 12,
}

const exact = (year: number): YearRange => ({ min: year, max: year })

/** Exact, approximate or unknown, but always including the true year. */
const blur = (random: Random, year: number): YearRange | undefined => {
  if (random.chance(0.3)) return undefined
  if (random.chance(0.6)) return exact(year)
  return { min: year - random.below(4), max: year + random.below(4) }
}

/**
 * Entries that really happened: each has a true start and end within a year, and everything stated
 * about it follows from them.
 */
const createTrueEntries = (seed: number): SequenceEntry[] => {
  const random = createRandom(seed)
  const lastYear = 3 + random.below(25)
  const truths = Array.from({ length: 2 + random.below(11) }, () => {
    const isEvent = random.chance(0.3)
    const from = random.next() * lastYear
    return { isEvent, from, to: isEvent ? from : from + random.next() * (lastYear / 2) }
  })

  return truths.map(({ isEvent, from, to }, index): SequenceEntry => {
    const ongoing = !isEvent && random.chance(0.1)
    const targets = new Set(
      Array.from({ length: random.below(4) }, () => random.below(truths.length)),
    )
    targets.delete(index)
    const eventYear = random.chance(0.7) ? exact(Math.floor(from)) : undefined

    return {
      key: `time:${index}`,
      id: String(index),
      type: isEvent ? 'event' : 'time',
      name: String(index),
      start: isEvent ? eventYear : blur(random, Math.floor(from)),
      end: isEvent ? eventYear : blur(random, Math.floor(to)),
      ongoing,
      relations: [...targets].flatMap((target) => {
        const other = truths[target]
        const key = `time:${target}` as const
        if (other.to <= from) return { relation: 'after' as const, target: key }
        if (to <= other.from) return ongoing ? [] : { relation: 'before' as const, target: key }
        return { relation: 'while' as const, target: key }
      }),
    }
  })
}

/** Marking an entry as ongoing changes its true end, so nothing can come after it any more. */
const withoutAfterOngoing = (entries: SequenceEntry[]): SequenceEntry[] => {
  const ongoing = new Set(entries.filter((entry) => entry.ongoing).map(({ key }) => key))
  return entries.map((entry) => ({
    ...entry,
    relations: entry.relations.filter(
      ({ relation, target }) => relation !== 'after' || !target || !ongoing.has(target),
    ),
  }))
}

/** Relations without any regard for the years, including broken ones. */
const createRandomEntries = (seed: number): SequenceEntry[] => {
  const random = createRandom(seed)
  const entries = createTrueEntries(seed + 1_000_000)
  return entries.map((entry) => ({
    ...entry,
    relations: Array.from({ length: random.below(3) }, () => ({
      relation: (['before', 'while', 'after'] as const)[random.below(3)],
      // One target more than there are entries, for a target that does not exist.
      target: random.chance(0.05) ? null : (`time:${random.below(entries.length + 1)}` as const),
    })),
  }))
}

type Span = { entry: SequenceEntry; start: number; end: number }

const layOut = (entries: SequenceEntry[]): { spans: Map<string, Span>; width: number } => {
  const { positions, width } = layoutSequence(entries, options)
  const spans = new Map<string, Span>()
  entries.forEach((entry) => {
    const position = positions.get(entry.key)
    if (position) {
      spans.set(entry.key, { entry, start: position.x, end: position.x + position.width })
    }
  })
  expect([...spans.keys()].sort()).toEqual([...findConnectedKeys(entries)].sort())
  return { spans, width }
}

const isEarlier = (a?: YearRange, b?: YearRange): boolean => !!a && !!b && a.max < b.min

const knownEnd = ({ end, ongoing }: SequenceEntry): YearRange | undefined =>
  ongoing ? undefined : end

/** Unless the end rules out a part of the range, which moves the middle. */
const middleOfStart = ({ start, end }: SequenceEntry): number | undefined =>
  start && (!end || start.max <= end.min) ? (start.min + start.max) / 2 : undefined

const isRelated = (entries: SequenceEntry[], { key, relations }: SequenceEntry): boolean =>
  relations.length > 0 || entries.some((other) => other.relations.some((r) => r.target === key))

/** What the known years alone demand, whatever the relations say. */
const collectYearErrors = (entries: SequenceEntry[]): string[] => {
  const { spans, width } = layOut(entries)
  const errors: string[] = []
  const check = (isRight: boolean, text: string, ...keys: string[]) => {
    if (!isRight) errors.push(`${keys.join(', ')}: ${text}`)
  }

  spans.forEach(({ entry, start, end }) => {
    const label = options.measure(entry)
    check(Number.isFinite(start) && start >= 0, 'position', entry.key)
    check(end - start >= label - 0.001, 'label does not fit', entry.key)
    check(end <= width + 0.001, 'beyond the right end', entry.key)
    if (entry.type === 'event' && !isRelated(entries, entry)) {
      check(Math.abs(end - start - label) < 0.001, 'event width', entry.key)
    }
    if (entry.ongoing) check(Math.abs(end - width) < 0.001, 'not at the right end', entry.key)
  })

  spans.forEach((a) =>
    spans.forEach((b) => {
      if (a === b) return
      const keys = [a.entry.key, b.entry.key]
      if (isEarlier(a.entry.start, b.entry.start)) {
        check(b.start >= a.start + options.stagger - 0.001, 'order of starts', ...keys)
      }
      if (isEarlier(knownEnd(a.entry), knownEnd(b.entry))) {
        check(b.end >= a.end + options.gap - 0.001, 'order of ends', ...keys)
      }
      if (isEarlier(knownEnd(a.entry), b.entry.start)) {
        check(b.start >= a.end + options.gap - 0.001, 'gap after an earlier entry', ...keys)
      }
      if (isEarlier(a.entry.start, knownEnd(b.entry))) {
        check(b.end >= a.start + 1, 'overlap', ...keys)
      }
      if (b.entry.ongoing && knownEnd(a.entry)) {
        check(b.end > a.end, 'ongoing entry ends before a known end', ...keys)
      }
      if (isRelated(entries, a.entry) || isRelated(entries, b.entry)) return
      const [first, second] = [a.entry, b.entry].map(middleOfStart)
      if (first !== undefined && first === second) {
        check(Math.abs(a.start - b.start) < 0.001, 'same start year', ...keys)
      }
      const [startOfA, endOfB] = [a.entry.start, knownEnd(b.entry)]
      if (startOfA && startOfA.min === endOfB?.max && startOfA.max === endOfB.min) {
        check(b.end > a.start, 'shared year', ...keys)
      }
    }),
  )
  return errors
}

/** The relations the layout does not show. */
const findMissing = (entries: SequenceEntry[], isExpected: (a: Span, b: Span) => boolean) => {
  const { spans } = layOut(entries)
  return entries.flatMap(({ key, relations }) =>
    relations.flatMap(({ relation, target }) => {
      const a = spans.get(key)
      const b = spans.get(target ?? '')
      if (!a || !b || a === b || !isExpected(a, b)) return []
      const isShown = {
        after: a.start >= b.end + options.gap - 0.001,
        before: b.start >= a.end + options.gap - 0.001,
        while: a.end >= b.start + 1 && b.end >= a.start + 1,
      }[relation]
      return isShown ? [] : `${key} ${relation} ${target}`
    }),
  )
}

type StatedLink = { from: number; to: number; relation: number }

/**
 * Direct translation of the definition, slow but simple: follows every path that does not cross
 * itself and keeps those that need all of their relations. Circles keep the start and end of an
 * event apart, comparing years does not.
 */
const findInvolved = (entries: SequenceEntry[]): Set<string> => {
  const indexes = new Map<string | null, number>(entries.map(({ key }, index) => [key, index]))
  // Each relation is one bit, so a set of relations is a number.
  let bit = 1
  const orders = entries.flatMap(({ relations }, a): StatedLink[] => [
    { from: a * 2, to: a * 2 + 1, relation: 0 },
    ...relations.flatMap(({ relation: kind, target }): StatedLink[] => {
      const b = indexes.get(target)
      if (b === undefined) return []
      const relation = bit
      bit *= 2
      if (kind === 'after') return [{ from: b * 2 + 1, to: a * 2, relation }]
      if (kind === 'before') return [{ from: a * 2 + 1, to: b * 2, relation }]
      return [
        { from: a * 2, to: b * 2 + 1, relation },
        { from: b * 2, to: a * 2 + 1, relation },
      ]
    }),
  ])

  /** The entries on each wrong path, by the relations it uses. */
  const wrong = new Map<number, Set<string>>()
  const follow = (
    links: StatedLink[],
    path: number[],
    used: number,
    isWrong: (last: number) => boolean,
  ): void => {
    const last = path[path.length - 1]
    if (path.length > 1 && isWrong(last)) {
      const passed = wrong.get(used) ?? new Set()
      path.forEach((node) => passed.add(entries[Math.floor(node / 2)].key))
      wrong.set(used, passed)
    }
    if (path.length > 1 && last === path[0]) return
    links.forEach(({ from, to, relation }) => {
      if (from !== last || path.slice(1).includes(to)) return
      follow(links, [...path, to], used | relation, isWrong)
    })
  }

  new Set(orders.map(({ from }) => from)).forEach((first) =>
    follow(orders, [first], 0, (last) => last === first),
  )

  const toYear = (node: number): number =>
    entries[Math.floor(node / 2)].type === 'event' ? node - (node % 2) : node
  const years = orders
    .map(({ from, to, relation }) => ({ from: toYear(from), to: toYear(to), relation }))
    .filter(({ from, to }) => from !== to)
  const earliest = (node: number): number => {
    const { start, end, ongoing } = entries[Math.floor(node / 2)]
    if (node % 2 === 1 && ongoing) return Infinity
    return (node % 2 ? end : start)?.min ?? -Infinity
  }
  const latest = (node: number): number => {
    const { start, end, ongoing } = entries[Math.floor(node / 2)]
    if (node % 2 === 1) return ongoing ? Infinity : (end?.max ?? Infinity)
    return start?.max ?? 1e9
  }
  entries.forEach((_, index) =>
    [index * 2, index * 2 + 1]
      .filter((node) => earliest(node) > -Infinity)
      .forEach((first) => follow(years, [first], 0, (last) => earliest(first) > latest(last))),
  )

  const sets = [...wrong.keys()]
  const needsAll = (used: number) =>
    !sets.some((other) => other !== used && (other & used) === other)
  return new Set(sets.filter(needsAll).flatMap((used) => [...(wrong.get(used) ?? [])]))
}

const seeds = Array.from({ length: RUNS }, (_, seed) => seed)

describe('generated entries', () => {
  it('finds no contradiction in relations that follow from true years', () => {
    seeds.forEach((seed) => {
      expect(findContradictions(withoutAfterOngoing(createTrueEntries(seed))), `${seed}`).toEqual(
        [],
      )
    })
  })

  it('shows every relation that follows from true years', () => {
    seeds.forEach((seed) => {
      const entries = withoutAfterOngoing(createTrueEntries(seed))
      expect(
        findMissing(entries, () => true),
        `seed ${seed}`,
      ).toEqual([])
    })
  })

  it('keeps the order of known years, also with relations that contradict them', () => {
    seeds.forEach((seed) => {
      expect(collectYearErrors(createTrueEntries(seed)), `true ${seed}`).toEqual([])
      expect(collectYearErrors(createRandomEntries(seed)), `random ${seed}`).toEqual([])
    })
  })

  it('names exactly the entries that take part in a contradiction', () => {
    seeds.forEach((seed) => {
      const entries = createRandomEntries(seed)
      const involved = findInvolved(entries)
      const expected = entries.map(({ key }) => key).filter((key) => involved.has(key))
      const single = entries.filter(({ key }) => findContradictionOf(entries, key))
      const all = new Set(findContradictions(entries).flatMap((found) => found.entries))

      expect(
        single.map(({ key }) => key),
        `seed ${seed}`,
      ).toEqual(expected)
      expect([...all].sort(), `seed ${seed}`).toEqual([...expected].sort())
    })
  })

  it('shows every relation between entries without a contradiction', () => {
    seeds.forEach((seed) => {
      const entries = createRandomEntries(seed)
      const wrong = new Set(findContradictions(entries).flatMap((found) => found.entries))
      const missing = findMissing(entries, (a, b) =>
        [a, b].every(({ entry }) => !wrong.has(entry.key)),
      )
      expect(missing, `seed ${seed}`).toEqual([])
    })
  })

  it('never lets two entries in one row touch', () => {
    seeds.forEach((seed) => {
      const { positions } = layoutSequence(createTrueEntries(seed), options)
      const items = [...positions].map(([key, position]) => ({ key, ...position }))
      const { rows, count } = assignRows(items, 4)
      items.forEach((a) =>
        items.forEach((b) => {
          if (a === b || rows.get(a.key) !== rows.get(b.key)) return
          const isApart = a.x + a.width + 4 <= b.x + 0.01 || b.x + b.width + 4 <= a.x + 0.01
          expect(isApart, `seed ${seed}: ${a.key}, ${b.key}`).toBe(true)
        }),
      )
      expect(count).toBe(items.length ? Math.max(...rows.values()) + 1 : 0)
    })
  })
})
