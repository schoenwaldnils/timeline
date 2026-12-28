import type {
  EntryKey,
  EntryType,
  SequenceEntry,
  SequenceLayout,
  TemporalRelationKind,
  YearRange,
} from '@/utils/sequence'

/** A year, or an approximate year as [earliest, latest]. */
type Year = number | [number, number]

type Options = {
  type?: EntryType
  start?: Year
  end?: Year
  ongoing?: boolean
  /** Written as "after b", with the name of the target. */
  relations?: string[]
}

const toRange = (year?: Year): YearRange | undefined => {
  if (year === undefined) return undefined
  return Array.isArray(year) ? { min: year[0], max: year[1] } : { min: year, max: year }
}

/** Names are unique in the tests, so every key uses the same prefix, whatever the type is. */
export const keyOf = (name: string): EntryKey => `time:${name}`

export const entry = (name: string, options: Options = {}): SequenceEntry => ({
  key: keyOf(name),
  id: name,
  type: options.type ?? 'time',
  name,
  start: toRange(options.start),
  end: toRange(options.end),
  ongoing: options.ongoing ?? false,
  relations: (options.relations ?? []).map((text) => {
    const [relation, target] = text.split(' ')
    return { relation: relation as TemporalRelationKind, target: keyOf(target) }
  }),
})

export const event = (name: string, year?: Year, relations?: string[]): SequenceEntry =>
  entry(name, { type: 'event', start: year, end: year, relations })

export const spanOf = ({ positions }: SequenceLayout, name: string) => {
  const position = positions.get(keyOf(name))
  if (!position) throw new Error(`${name} has no position`)
  return { start: position.x, end: position.x + position.width, width: position.width }
}
