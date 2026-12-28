import {
  type Contradiction,
  type EntryKey,
  findContradictions,
  type SequenceEntry,
  type TemporalRelationKind,
  type YearRange,
} from '@/utils/sequence'

const RELATION_TEXT: Record<TemporalRelationKind, string> = {
  before: 'is before',
  while: 'overlaps',
  after: 'is after',
}

const describeRange = ({ min, max }: YearRange): string =>
  min === max ? `in ${min}` : `between ${min} and ${max}`

const describeYears = ({ type, start, end, ongoing }: SequenceEntry): string | null => {
  if (type === 'event') return start ? `is ${describeRange(start)}` : null

  const parts = [
    start && `starts ${describeRange(start)}`,
    // The end of an ongoing entry is ignored, so it cannot be a reason either.
    end && !ongoing && `ends ${describeRange(end)}`,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' and ') : null
}

/**
 * Says in plain language which statements cannot all be true. Years and "ongoing" are mentioned
 * only if the relations alone would be possible.
 */
export const describeContradiction = (
  { entries: keys, relations }: Contradiction,
  entries: SequenceEntry[],
): string => {
  const involved = keys.flatMap((key) => {
    const entry = entries.find((candidate) => candidate.key === key)
    return entry
      ? [{ ...entry, relations: relations.filter((relation) => relation.entry === key) }]
      : []
  })
  const quote = (key: EntryKey): string =>
    `"${involved.find((entry) => entry.key === key)?.name || 'Unnamed entry'}"`

  const withoutYears = (entry: SequenceEntry) => ({ ...entry, start: undefined, end: undefined })
  const withoutOngoing = (entry: SequenceEntry) => ({
    ...entry,
    ongoing: false,
    end: entry.ongoing ? undefined : entry.end,
  })
  const isPossible = (changed: SequenceEntry[]) => findContradictions(changed).length === 0
  const isYears = isPossible(involved.map(withoutYears))
  const isOngoing = isPossible(involved.map(withoutOngoing))
  // Each of the two can be a reason on its own. Then the relations are only possible without both.
  const isEither =
    !isYears && !isOngoing && isPossible(involved.map(withoutYears).map(withoutOngoing))
  const yearsMatter = isYears || isEither
  const ongoingMatters = isOngoing || isEither

  const relationTexts = relations.map(
    ({ entry, relation, target }) => `${quote(entry)} ${RELATION_TEXT[relation]} ${quote(target)}`,
  )
  const reasonTexts = involved.flatMap((entry) => {
    const years = yearsMatter ? describeYears(entry) : null
    return [
      ...(years ? [`${quote(entry.key)} ${years}`] : []),
      ...(ongoingMatters && entry.ongoing ? [`${quote(entry.key)} is ongoing`] : []),
    ]
  })

  return [relationTexts, reasonTexts]
    .filter((texts) => texts.length > 0)
    .map((texts) => `${texts.join(', ')}.`)
    .join(' ')
}
