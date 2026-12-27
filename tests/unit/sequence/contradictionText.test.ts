import { describe, expect, it } from 'vitest'

import { describeContradiction } from '@/lib/sequenceContradictionText'
import type { SequenceEntry } from '@/utils/sequence'
import { findContradictions } from '@/utils/sequence'

import { entry, event } from './helpers'

const describeAll = (entries: SequenceEntry[]): string[] =>
  findContradictions(entries).map((found) => describeContradiction(found, entries))

describe('describeContradiction', () => {
  it('names only the relations of a circle', () => {
    const text = describeAll([
      entry('a', { start: 1000, relations: ['after b'] }),
      entry('b', { relations: ['after a'] }),
    ])
    expect(text).toHaveLength(1)
    expect(text[0]).toContain('"a" is after "b"')
    expect(text[0]).toContain('"b" is after "a"')
    expect(text[0]).not.toContain('1000')
  })

  it('names the years if they are the reason', () => {
    expect(describeAll([event('a', 900, ['after b']), event('b', 1000)])).toEqual([
      '"a" is after "b". "b" is in 1000, "a" is in 900.',
    ])
  })

  it('names "ongoing" if it is the reason', () => {
    expect(
      describeAll([
        entry('a', { relations: ['after o'] }),
        entry('o', { start: 1000, ongoing: true }),
      ]),
    ).toEqual(['"a" is after "o". "o" is ongoing.'])
  })

  it('names years and "ongoing" if each of them rules the relation out', () => {
    const [text] = describeAll([
      entry('a', { start: 900, relations: ['after o'] }),
      entry('o', { start: 1000, ongoing: true }),
    ])
    expect(text).toContain('"o" starts in 1000')
    expect(text).toContain('"a" starts in 900')
    expect(text).toContain('"o" is ongoing')
  })
})
