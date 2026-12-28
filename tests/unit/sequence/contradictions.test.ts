import { describe, expect, it } from 'vitest'

import type { SequenceEntry } from '@/utils/sequence'
import { findConnectedKeys, findContradictionOf, findContradictions } from '@/utils/sequence'

import { entry, event, keyOf } from './helpers'

/** The names per contradiction, sorted, because the order within one has no meaning. */
const namesOf = (entries: SequenceEntry[]): string[][] =>
  findContradictions(entries).map((found) => found.entries.map((key) => key.split(':')[1]).sort())

const isInvolved = (entries: SequenceEntry[], name: string): boolean =>
  findContradictionOf(entries, keyOf(name)) !== null

describe('findContradictions', () => {
  it.each([
    ['after', 'b after a'],
    ['before', 'a before b'],
    ['while', 'b while a'],
  ])('accepts %s for undated entries', (_, text) => {
    const [holder, ...relation] = text.split(' ')
    const entries = ['a', 'b'].map((name) =>
      entry(name, { relations: name === holder ? [relation.join(' ')] : [] }),
    )
    expect(findContradictions(entries)).toEqual([])
  })

  it('compares relations with known years', () => {
    const early = entry('early', { start: 900, end: 950 })
    const late = { start: 1000, end: 1050 }

    expect(
      findContradictions([early, entry('late', { ...late, relations: ['after early'] })]),
    ).toEqual([])
    expect(namesOf([early, entry('late', { ...late, relations: ['before early'] })])).toEqual([
      ['early', 'late'],
    ])
    expect(namesOf([early, entry('late', { ...late, relations: ['while early'] })])).toEqual([
      ['early', 'late'],
    ])
  })

  it('accepts a shared year for every relation', () => {
    const a = entry('a', { start: 900, end: 1000 })
    const b = (relation: string) => entry('b', { start: 1000, end: 1100, relations: [relation] })

    expect(findContradictions([a, b('after a')])).toEqual([])
    expect(findContradictions([a, b('while a')])).toEqual([])
  })

  it('accepts two entries of the same year one after the other', () => {
    expect(findContradictions([event('a', 1000), event('b', 1000, ['after a'])])).toEqual([])
  })

  it('finds a circle over three undated entries and names its relations', () => {
    const entries = [
      entry('a', { relations: ['after b'] }),
      entry('b', { relations: ['after c'] }),
      entry('c', { relations: ['after a'] }),
      entry('d', { relations: ['after a'] }),
    ]
    const [found, ...others] = findContradictions(entries)

    expect(others).toEqual([])
    expect([...found.entries].sort()).toEqual(['a', 'b', 'c'].map(keyOf))
    expect(found.relations).toHaveLength(3)
    expect(found.relations).toContainEqual({
      entry: keyOf('a'),
      relation: 'after',
      target: keyOf('b'),
    })
  })

  it('accepts circles that only consist of overlaps', () => {
    const entries = [
      entry('a', { relations: ['while b'] }),
      entry('b', { relations: ['while c'] }),
      entry('c', { relations: ['while a'] }),
    ]
    expect(findContradictions(entries)).toEqual([])
  })

  it.each([
    ['a long period', entry('c', { start: 900, end: 1100 })],
    ['an undated period', entry('c')],
    ['an event', event('c', 1000)],
    ['an undated event', event('c')],
  ])('accepts two entries that follow each other within %s', (_, c) => {
    const a = entry('a', { relations: ['while c', 'after b'] })
    const b = entry('b', { relations: ['while c'] })
    expect(findContradictions([a, b, c])).toEqual([])
  })

  describe('with an event without a year, which still happens in a single year', () => {
    const a = entry('a', { start: 900, end: 1000 })
    const x = event('x', undefined, ['while a', 'while b'])

    it('finds two overlapping entries that lie years apart', () => {
      const entries = [a, entry('b', { start: 1001, end: 1100 }), x]

      expect(namesOf(entries)).toEqual([['a', 'b', 'x']])
      const found = findContradictionOf(entries, keyOf('x'))
      expect(new Set(found?.entries)).toEqual(new Set(['a', 'b', 'x'].map(keyOf)))
      expect(new Set(found?.relations)).toEqual(
        new Set([
          { entry: keyOf('x'), relation: 'while', target: keyOf('a') },
          { entry: keyOf('x'), relation: 'while', target: keyOf('b') },
        ]),
      )
    })

    it.each([
      ['share a year', entry('b', { start: 1000, end: 1100 })],
      ['overlap', entry('b', { start: 950, end: 1100 })],
      ['may share an approximate year', entry('b', { start: [1000, 1020], end: 1100 })],
      ['have unknown years', entry('b')],
    ])('accepts two overlapping entries that %s', (_, b) => {
      expect(findContradictions([a, b, x])).toEqual([])
    })

    it('finds an approximate year that lies too late', () => {
      const b = entry('b', { start: [1001, 1020], end: 1100 })
      expect(namesOf([a, b, x])).toEqual([['a', 'b', 'x']])
    })

    it('finds an event after something that ended later than what it overlaps', () => {
      const afterB = event('x', undefined, ['while a', 'after b'])

      expect(namesOf([a, entry('b', { end: 1001 }), afterB])).toEqual([['a', 'b', 'x']])
      expect(findContradictions([a, entry('b', { end: 1000 }), afterB])).toEqual([])
    })

    it('follows chains', () => {
      const chain = [
        a,
        event('x', undefined, ['while a', 'while m']),
        entry('m', { relations: ['after y'] }),
        event('y', undefined, ['while b']),
      ]
      expect(namesOf([...chain, entry('b', { start: 1001 })])).toEqual([['a', 'b', 'm', 'x', 'y']])
      expect(findContradictions([...chain, entry('b', { start: 1000 })])).toEqual([])
    })

    it('does not blame entries that share the year of a wrong event', () => {
      const entries = [
        a,
        entry('b', { start: 1001, end: 1100 }),
        x,
        entry('p', { relations: ['while x'] }),
        entry('q', { relations: ['while x', 'after p'] }),
      ]
      expect(namesOf(entries)).toEqual([['a', 'b', 'x']])
      expect(isInvolved(entries, 'q')).toBe(false)
    })

    it('does not apply the rule to periods', () => {
      const b = entry('b', { start: 1001, end: 1100 })
      expect(findContradictions([a, b, entry('x', { relations: ['while a', 'while b'] })])).toEqual(
        [],
      )
    })
  })

  it('finds years in the wrong order through undated entries', () => {
    const entries = [
      entry('x', { start: 1000, end: 1100 }),
      entry('y', { relations: ['after x'] }),
      entry('z', { start: 1050, relations: ['after y'] }),
    ]
    expect(namesOf(entries)).toEqual([['x', 'y', 'z']])
  })

  it('uses the whole range of an approximate year', () => {
    const y = entry('y', { end: 990 })
    const x = (start: [number, number]) => entry('x', { start, relations: ['after y'] })

    expect(findContradictions([y, x([960, 1000])])).toEqual([])
    expect(findContradictions([y, x([960, 990])])).toEqual([])
    expect(namesOf([y, x([960, 989])])).toEqual([['x', 'y']])
  })

  it('lets nothing follow an ongoing entry, dated or not', () => {
    const ongoing = entry('o', { start: 1000, ongoing: true })

    expect(namesOf([ongoing, entry('x', { relations: ['after o'] })])).toEqual([['o', 'x']])
    expect(namesOf([ongoing, entry('x', { start: 3000, relations: ['after o'] })])).toEqual([
      ['o', 'x'],
    ])
    expect(namesOf([entry('o', { ongoing: true, relations: ['before x'] }), entry('x')])).toEqual([
      ['o', 'x'],
    ])
    expect(
      findContradictions([ongoing, entry('x', { start: 3000, relations: ['while o'] })]),
    ).toEqual([])
    expect(findContradictions([ongoing, entry('x', { relations: ['before o'] })])).toEqual([])
  })

  it('does not treat an unknown end as ongoing', () => {
    const entries = [
      entry('a', { start: 1000 }),
      entry('b', { start: 1200, relations: ['after a'] }),
    ]
    expect(findContradictions(entries)).toEqual([])
  })

  it('only reports contradictions with a relation', () => {
    expect(findContradictions([entry('a', { start: 1000, end: 900 })])).toEqual([])
    expect(isInvolved([entry('a', { start: 1000, end: 900 })], 'a')).toBe(false)
  })

  it('reports each contradiction once, also if both sides state it', () => {
    const entries = [
      entry('a', { start: 1000, end: 1010, relations: ['after b'] }),
      entry('b', { start: 1100, end: 1110, relations: ['before a'] }),
      entry('c', { relations: ['after d'] }),
      entry('d', { relations: ['after c'] }),
    ]
    expect(namesOf(entries)).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
    expect(findContradictions(entries)).toEqual(findContradictions(entries))
  })

  it('copes with missing targets and relations to itself', () => {
    const missing = {
      ...entry('a', { start: 1, relations: ['after nobody', 'while a'] }),
    }
    missing.relations.push({ relation: 'after', target: null })

    expect(findContradictions([missing])).toEqual([])
    expect(namesOf([entry('a', { relations: ['after a'] })])).toEqual([['a']])
    expect(namesOf([entry('a', { relations: ['before a'] })])).toEqual([['a']])
    expect(findContradictions([])).toEqual([])
  })
})

describe('findContradictionOf', () => {
  const entries = [
    entry('a', { start: 1000, end: 1010, relations: ['after b'] }),
    entry('b', { start: 1100, end: 1110 }),
    entry('next', { start: 1200, relations: ['after b'] }),
    entry('undated', { relations: ['while a'] }),
    entry('alone', { start: 1000 }),
  ]

  it('names the entries and relations to both entries involved', () => {
    const expected = {
      entries: expect.arrayContaining([keyOf('a'), keyOf('b')]) as unknown,
      relations: [{ entry: keyOf('a'), relation: 'after', target: keyOf('b') }],
    }
    expect(findContradictionOf(entries, keyOf('a'))).toEqual(expected)
    expect(findContradictionOf(entries, keyOf('b'))).toEqual(expected)
  })

  it.each(['next', 'undated', 'alone', 'nobody'])('ignores the contradiction for %s', (name) => {
    expect(isInvolved(entries, name)).toBe(false)
  })

  it('does not blame entries that only surround one side of a contradiction', () => {
    const years = [
      entry('p', { start: 1000, relations: ['before q'] }),
      entry('q', { start: 900 }),
      event('x', undefined, ['while p']),
      entry('y', { relations: ['while p'] }),
      entry('z', { relations: ['while p', 'after y'] }),
    ]
    expect(namesOf(years)).toEqual([['p', 'q']])
    const circle = [
      entry('a', { relations: ['after w'] }),
      entry('w', { relations: ['after a'] }),
      entry('y', { relations: ['while a'] }),
      entry('z', { relations: ['while a', 'after y'] }),
    ]
    expect(namesOf(circle)).toEqual([['a', 'w']])
  })

  it('blames only the entry directly after an ongoing one, not those that follow it', () => {
    const entries = [
      entry('o', { start: 1000, ongoing: true }),
      entry('y', { relations: ['after o'] }),
      entry('z', { relations: ['after y'] }),
    ]
    expect(namesOf(entries)).toEqual([['o', 'y']])
  })

  it('explains with the fewest entries', () => {
    const long = [
      entry('a', { relations: ['after b', 'after d'] }),
      entry('b', { relations: ['after c'] }),
      entry('c', { relations: ['after a'] }),
      entry('d', { relations: ['after a'] }),
    ]
    const found = findContradictionOf(long, keyOf('a'))
    expect(new Set(found?.entries)).toEqual(new Set([keyOf('a'), keyOf('d')]))
    expect(found?.relations).toHaveLength(2)
  })
})

describe('findConnectedKeys', () => {
  const namesConnected = (entries: SequenceEntry[]) =>
    [...findConnectedKeys(entries)].map((key) => key.split(':')[1]).sort()

  it('follows chains in both directions, starting from any known year', () => {
    const entries = [
      entry('start', { start: 1000 }),
      entry('end', { end: 1000 }),
      entry('one', { relations: ['after start'] }),
      entry('two', { relations: ['while one'] }),
      entry('three'),
      entry('four', { relations: ['before three', 'after two'] }),
    ]
    expect(namesConnected(entries)).toEqual(['end', 'four', 'one', 'start', 'three', 'two'])
  })

  it('leaves out entries without a path to a year', () => {
    const entries = [
      entry('dated', { start: 1000 }),
      entry('alone'),
      entry('ongoing', { ongoing: true }),
      entry('x', { relations: ['after y'] }),
      entry('y', { relations: ['after nobody', 'after y'] }),
    ]
    expect(namesConnected(entries)).toEqual(['dated'])
  })
})
