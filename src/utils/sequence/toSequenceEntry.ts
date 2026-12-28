import type { EntryKey, EntryType, SequenceEntry, TemporalRelationKind, YearRange } from './types'

/** Legacy marker in the event data for "the present day". */
const PRESENT_DAY = 2020

/**
 * The fields the order depends on, as Payload returns them. Everything is optional, because
 * validation also passes half-filled documents.
 */
export type SequenceSource = {
  id?: number | string | null
  name?: string | null
  year?: number | null
  startYear?: number | null
  startBlurriness?: number | null
  endYear?: number | null
  endBlurriness?: number | null
  ongoing?: boolean | null
  temporalRelations?:
    | {
        relation?: TemporalRelationKind | null
        target?: {
          relationTo: EntryType
          value?: number | string | { id: number | string } | null
        } | null
      }[]
    | null
}

export const toEntryKey = (type: EntryType, id: number | string): EntryKey => `${type}:${id}`

const exactly = (year: number): YearRange => ({ min: year, max: year })

const startRange = ({ startYear, startBlurriness }: SequenceSource): YearRange | undefined =>
  startYear == null ? undefined : { min: startYear, max: startYear + (startBlurriness ?? 0) }

const endRange = ({ endYear, endBlurriness }: SequenceSource): YearRange | undefined =>
  endYear == null ? undefined : { min: endYear - (endBlurriness ?? 0), max: endYear }

const eventRange = ({ year }: SequenceSource): YearRange | undefined =>
  year == null ? undefined : exactly(year === PRESENT_DAY ? new Date().getFullYear() : year)

export const toSequenceEntry = (type: EntryType, source: SequenceSource): SequenceEntry => {
  const id = String(source.id ?? '')

  return {
    key: toEntryKey(type, id),
    id,
    type,
    name: source.name ?? '',
    start: type === 'event' ? eventRange(source) : startRange(source),
    end: type === 'event' ? eventRange(source) : endRange(source),
    ongoing: type !== 'event' && !!source.ongoing,
    relations: (source.temporalRelations ?? []).flatMap(({ relation, target }) => {
      if (!relation) return []
      const value = typeof target?.value === 'object' ? target.value?.id : target?.value
      return [
        {
          relation,
          target: target && value != null ? toEntryKey(target.relationTo, value) : null,
        },
      ]
    }),
  }
}
