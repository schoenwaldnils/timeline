import { describe, expect, it } from 'vitest'

import type { SequenceEntry } from '@/utils/sequence'
import { assignRows, layoutSequence } from '@/utils/sequence'

import { entry, event, keyOf, spanOf } from './helpers'

const LABEL = 50
const GAP = 6
const STAGGER = 12

const layOut = (entries: SequenceEntry[]) => {
  const layout = layoutSequence(entries, { measure: () => LABEL, gap: GAP, stagger: STAGGER })
  return { layout, span: (name: string) => spanOf(layout, name) }
}

type Span = { start: number; end: number }
const overlap = (a: Span, b: Span): number => Math.min(a.end, b.end) - Math.max(a.start, b.start)

describe('layoutSequence with known years', () => {
  it('shows order without a scale', () => {
    const { span } = layOut([
      entry('late', { start: 5000, end: 5001 }),
      entry('a', { start: 1000, end: 1100 }),
      entry('b', { start: 1001, end: 1200 }),
    ])
    expect(span('a').start).toBe(0)
    expect(span('b').start).toBe(STAGGER)
    expect(span('b').end).toBeGreaterThanOrEqual(span('a').end)
    expect(span('late').start).toBe(span('b').end + GAP)
  })

  it('never reverses the ends of nested entries', () => {
    const { span } = layOut([
      entry('outer', { start: 1000, end: 1100 }),
      entry('inner', { start: 1010, end: 1020 }),
      event('last', 1090),
    ])
    expect(span('last').start).toBeGreaterThanOrEqual(span('inner').end + GAP)
    expect(span('outer').end).toBeGreaterThanOrEqual(span('last').end)
  })

  it('shows that two entries end in different years, even if one has a long label', () => {
    const layout = layoutSequence(
      [entry('a', { start: 1000, end: 1100 }), entry('b', { start: 1001, end: 1300 })],
      { measure: ({ id }) => (id === 'a' ? 150 : 80), gap: 6, stagger: 16 },
    )
    expect(spanOf(layout, 'b').end).toBeGreaterThanOrEqual(spanOf(layout, 'a').end + 6)
  })

  it('starts and ends entries of the same year in line', () => {
    const { span } = layOut([
      entry('first', { start: 990, end: 1100 }),
      entry('a', { start: 1000, end: 1100 }),
      entry('b', { start: 1000, end: 1200 }),
      event('c', 1000),
    ])
    expect(span('b').start).toBe(span('a').start)
    expect(span('c').start).toBe(span('a').start)
    expect(span('a').end).toBe(span('first').end)
  })

  it('treats a shared year without a relation as an overlap', () => {
    const { span } = layOut([
      entry('a', { start: 900, end: 1000 }),
      entry('b', { start: 1000, end: 1100 }),
    ])
    expect(overlap(span('a'), span('b'))).toBeGreaterThan(0)
  })

  it('uses the middle of an approximate year', () => {
    const { span } = layOut([
      entry('approximate', { start: [960, 1000] }),
      entry('before', { start: 979 }),
      entry('same', { start: 980 }),
      entry('after', { start: 981 }),
    ])
    expect(span('approximate').start).toBe(span('same').start)
    expect(span('approximate').start).toBe(span('before').start + STAGGER)
    expect(span('after').start).toBe(span('approximate').start + STAGGER)
  })

  it('gives events exactly the width of their label', () => {
    const { span } = layOut([
      entry('long', { start: 900, end: 1200, relations: ['while c'] }),
      event('a', 1000),
      event('b', 1001),
      event('c', 1000),
    ])
    expect([span('a').width, span('b').width, span('c').width]).toEqual([LABEL, LABEL, LABEL])
  })

  it('makes an entry with an unknown end as wide as its label', () => {
    const { span } = layOut([entry('a', { start: 1000 }), event('b', 1500)])
    expect(span('a').width).toBe(LABEL)
  })

  it('makes an entry with only an end as short as possible', () => {
    const { layout, span } = layOut([
      entry('long', { start: 900, end: 1000 }),
      event('late', 1100),
      entry('a', { end: 1200 }),
    ])
    expect(span('a').width).toBe(LABEL)
    expect(span('a').end).toBeGreaterThanOrEqual(span('late').end)
    expect(layout.width).toBe(span('a').end)
  })

  it('lets ongoing entries reach the right end, beyond every known end', () => {
    const { layout, span } = layOut([
      entry('a', { start: 1000, ongoing: true }),
      entry('b', { start: 1500, ongoing: true }),
      entry('c', { start: 1400, end: 2000 }),
    ])
    expect(span('a').end).toBe(layout.width)
    expect(span('b').end).toBe(layout.width)
    expect(layout.width).toBeGreaterThan(span('c').end)
  })
})

describe('layoutSequence with relations', () => {
  const target = entry('target', { start: 1000, end: 1100 })
  const others = [
    event('first', 900),
    event('second', 950),
    target,
    entry('long', { start: 960, end: 1500 }),
    event('last', 1200),
  ]

  it.each([
    ['stated by the entry', [...others, entry('x', { relations: ['after target'] })]],
    [
      'stated by the target',
      [
        ...others.map((o) =>
          o === target ? { ...o, relations: entry('', { relations: ['before x'] }).relations } : o,
        ),
        entry('x'),
      ],
    ],
  ])('puts "after" directly right of the target, %s', (_, entries) => {
    const { span } = layOut(entries)
    expect(span('x')).toMatchObject({ start: span('target').end + GAP, width: LABEL })
  })

  it.each([
    ['stated by the entry', [...others, entry('x', { relations: ['before target'] })]],
    [
      'stated by the target',
      [
        ...others.map((o) =>
          o === target ? { ...o, relations: entry('', { relations: ['after x'] }).relations } : o,
        ),
        entry('x'),
      ],
    ],
  ])('puts "before" directly left of the target, %s', (_, entries) => {
    const { span } = layOut(entries)
    expect(span('x')).toMatchObject({ end: span('target').start - GAP, width: LABEL })
  })

  it.each([
    ['stated by the entry', [...others, entry('x', { relations: ['while target'] })]],
    [
      'stated by the target',
      [
        ...others.map((o) =>
          o === target ? { ...o, relations: entry('', { relations: ['while x'] }).relations } : o,
        ),
        entry('x'),
      ],
    ],
    ['for an event', [...others, event('x', undefined, ['while target'])]],
  ])('starts "while" in line with the target, %s', (_, entries) => {
    const { span } = layOut(entries)
    expect(span('x')).toMatchObject({ start: span('target').start, width: LABEL })
  })

  it('follows chains in both directions', () => {
    const { span } = layOut([
      ...others,
      entry('b2', { relations: ['before b1'] }),
      entry('b1', { relations: ['before target'] }),
      entry('a2', { relations: ['after a1'] }),
      entry('a1', { relations: ['after target'] }),
    ])
    expect(span('b1').end).toBe(span('target').start - GAP)
    expect(span('b2').end).toBe(span('b1').start - GAP)
    expect(span('a1').start).toBe(span('target').end + GAP)
    expect(span('a2').start).toBe(span('a1').end + GAP)
  })

  it('moves everything right if the first entry gets a predecessor', () => {
    const { span } = layOut([
      event('a', 1000),
      event('b', 1001),
      entry('x', { relations: ['before a'] }),
    ])
    expect(span('x').start).toBe(0)
    expect(span('a').start).toBe(LABEL + GAP)
    expect(span('b').start).toBe(span('a').end + GAP)
  })

  it('uses the latest of several overlapping targets that is possible', () => {
    const early = entry('early', { start: 1000, end: 1100 })
    const late = entry('late', { start: 1050, end: 1200 })
    const apart = entry('apart', { start: 1150, end: 1200 })

    const both = layOut([early, late, entry('x', { relations: ['while early', 'while late'] })])
    expect(both.span('x').start).toBe(both.span('late').start)

    // Starting with "apart" would be too late to overlap "early".
    const { span } = layOut([
      early,
      apart,
      entry('x', { relations: ['while early', 'while apart'] }),
    ])
    expect(span('x').start).toBe(span('early').start)
    expect(overlap(span('x'), span('apart'))).toBeGreaterThan(0)
  })

  it('stretches an entry with a known end from its "after" target to that end', () => {
    const { span } = layOut([
      event('a', 1000),
      event('b', 1100),
      event('c', 1200),
      entry('x', { end: 1300, relations: ['after a'] }),
    ])
    expect(span('x').start).toBe(span('a').end + GAP)
    expect(span('x').end).toBeGreaterThanOrEqual(span('c').end)
  })

  it('widens an unknown end for an overlap', () => {
    const { span } = layOut([
      event('a', 1000),
      event('b', 1100),
      event('c', 1200),
      entry('x', { start: 1000, relations: ['while c'] }),
    ])
    expect(span('x').start).toBe(span('a').start)
    expect(overlap(span('x'), span('c'))).toBeGreaterThan(0)
  })

  it('puts entries of the same year one after the other', () => {
    const { span } = layOut([
      event('b', 1000, ['after a']),
      event('a', 1000),
      entry('c', { start: 1000, end: 1000 }),
      event('next', 1001),
    ])
    expect(span('b').start).toBe(span('a').end + GAP)
    // "c" has no relation, so it must not seem to come before or after one of them.
    expect(overlap(span('c'), span('a'))).toBeGreaterThan(0)
    expect(overlap(span('c'), span('b'))).toBeGreaterThan(0)
    expect(span('next').start).toBeGreaterThanOrEqual(span('b').end + GAP)
  })

  it('lets a relation win over the middle of an approximate year', () => {
    const { span } = layOut([
      entry('x', { start: [960, 1000], relations: ['after y'] }),
      entry('y', { start: 900, end: 990 }),
      entry('z', { start: 985, end: 1100 }),
    ])
    expect(span('x').start).toBeGreaterThanOrEqual(span('y').end + GAP)
    // After 990 means after 985 as well, although the middle would be 980.
    expect(span('x').start).toBeGreaterThan(span('z').start)
  })

  it.each([
    ['a long period', entry('c', { start: 900, end: 1100 })],
    ['an event', event('c', 1000)],
    // The first entry is only there so that the others are connected to a year.
    ['an undated event', event('c', undefined, ['after first'])],
  ])('shows two entries that follow each other within %s', (_, c) => {
    const { span } = layOut([
      entry('a', { relations: ['while c', 'after b'] }),
      entry('b', { relations: ['while c'] }),
      c,
      event('first', 800),
    ])
    expect(span('a').start).toBeGreaterThanOrEqual(span('b').end + GAP)
    expect(overlap(span('a'), span('c'))).toBeGreaterThan(0)
    expect(overlap(span('b'), span('c'))).toBeGreaterThan(0)
  })

  it('fits two entries that follow each other within a narrow event', () => {
    const layout = layoutSequence(
      [event('a', 1000, ['while c', 'after b']), event('b', 1000, ['while c']), event('c', 1000)],
      { measure: () => 20, gap: 6, stagger: 16 },
    )
    const [a, b, c] = ['a', 'b', 'c'].map((name) => spanOf(layout, name))
    expect(a.start).toBe(b.end + 6)
    expect(overlap(a, c)).toBeGreaterThan(0)
    expect(overlap(b, c)).toBeGreaterThan(0)
  })

  it('widens an event for a whole sequence within its year', () => {
    const { span } = layOut([
      event('c', 1000, ['while a', 'while b']),
      entry('a'),
      entry('x', { relations: ['after a'] }),
      entry('b', { relations: ['after x'] }),
    ])
    expect(span('x').start).toBeGreaterThanOrEqual(span('a').end + GAP)
    expect(span('b').start).toBeGreaterThanOrEqual(span('x').end + GAP)
    expect(overlap(span('a'), span('c'))).toBeGreaterThan(0)
    expect(overlap(span('b'), span('c'))).toBeGreaterThan(0)
  })

  it('shows an event during three reigns that follow each other in its year', () => {
    const { span } = layOut([
      entry('josiah', { start: -640, end: -609 }),
      entry('jehoahaz', { start: -609, end: -609, relations: ['after josiah'] }),
      entry('jehoiakim', { start: -609, end: -598, relations: ['after jehoahaz'] }),
      event('campaign', -609, ['while josiah', 'while jehoahaz', 'while jehoiakim']),
    ])
    ;['josiah', 'jehoahaz', 'jehoiakim'].forEach((name) =>
      expect(overlap(span(name), span('campaign')), name).toBeGreaterThan(0),
    )
  })

  it('ignores relations that contradict the years or an earlier relation', () => {
    const years = [entry('a', { start: 1000, end: 1010 }), entry('b', { start: 1100, end: 1110 })]
    const wrong = [
      { ...years[0], relations: entry('', { relations: ['after b'] }).relations },
      years[1],
    ]
    expect(layOut(wrong).layout).toEqual(layOut(years).layout)

    const { span } = layOut([
      entry('x', { relations: ['after a'] }),
      entry('y', { relations: ['after x'] }),
      entry('z', { relations: ['after y', 'before x'] }),
      ...years,
    ])
    expect(span('x').start).toBe(span('a').end + GAP)
    expect(span('y').start).toBe(span('x').end + GAP)
    expect(span('z').start).toBe(span('y').end + GAP)
  })

  it('ignores exactly the relation that puts an undated event into a second year', () => {
    const { span } = layOut([
      event('x', undefined, ['while a', 'while b']),
      entry('a', { start: 900, end: 1000 }),
      entry('b', { start: 1001, end: 1100, relations: ['while y'] }),
      event('y', undefined, ['before late']),
      event('late', 1050),
    ])
    expect(span('x').start).toBe(span('a').start)
    expect(overlap(span('x'), span('b'))).toBeLessThanOrEqual(0)
    expect(overlap(span('y'), span('b'))).toBeGreaterThan(0)
    expect(span('late').start).toBeGreaterThanOrEqual(span('y').end + GAP)
  })

  it('lets an undated event win over the middle of approximate years', () => {
    const { span } = layOut([
      entry('a', { start: 900, end: [960, 1000] }),
      entry('b', { start: [970, 1010], end: 1100 }),
      event('x', undefined, ['while a', 'while b']),
      entry('z', { start: 985 }),
    ])
    expect(overlap(span('x'), span('a'))).toBeGreaterThan(0)
    expect(overlap(span('x'), span('b'))).toBeGreaterThan(0)
    expect(overlap(span('a'), span('b'))).toBeGreaterThan(0)
  })

  it('still positions entries whose only relation is impossible', () => {
    const { layout, span } = layOut([
      entry('o', { start: 1000, ongoing: true }),
      entry('x', { relations: ['after o'] }),
      entry('broken', { start: 1200, end: 1100, relations: ['after broken'] }),
    ])
    expect(layout.positions.size).toBe(3)
    expect(span('x').start).toBeGreaterThanOrEqual(0)
    expect(span('broken').width).toBe(LABEL)
  })

  it('leaves out unconnected entries and survives missing targets', () => {
    const dated = entry('a', { start: 1000, relations: ['after nobody'] })
    dated.relations.push({ relation: 'before', target: null })
    const { layout } = layOut([dated, entry('x'), entry('y', { relations: ['while x'] })])

    expect([...layout.positions.keys()]).toEqual([keyOf('a')])
    expect(layOut([]).layout).toEqual({ positions: new Map(), width: 0 })
  })
})

describe('assignRows', () => {
  const item = (name: string, x: number, width: number) => ({ key: keyOf(name), x, width })

  it('fills the first free row from left to right', () => {
    const { rows, count } = assignRows(
      [item('d', 60, 10), item('c', 54, 10), item('b', 10, 100), item('a', 0, 50)],
      4,
    )
    expect(Object.fromEntries(rows)).toEqual({
      [keyOf('a')]: 0,
      [keyOf('b')]: 1,
      [keyOf('c')]: 0,
      [keyOf('d')]: 2,
    })
    expect(count).toBe(3)
  })

  it('needs the whole gap between neighbours', () => {
    expect(assignRows([item('a', 0, 50), item('b', 53, 10)], 4).count).toBe(2)
    expect(assignRows([item('a', 0, 50), item('b', 54, 10)], 4).count).toBe(1)
  })

  it('does not depend on the order of the input', () => {
    const items = [item('a', 0, 50), item('b', 0, 50), item('c', 0, 80), item('d', 60, 10)]
    expect(Object.fromEntries(assignRows([...items].reverse(), 4).rows)).toEqual(
      Object.fromEntries(assignRows(items, 4).rows),
    )
    expect(assignRows([], 4)).toEqual({ rows: new Map(), count: 0 })
  })
})
