/** Terms follow GLOSSARY.md. Pure types shared by validation, dashboard and Sequence view. */
export type EntryType = 'person' | 'time' | 'event'
export type TemporalRelationKind = 'before' | 'while' | 'after'

/** Unique across collections, e.g. `event:46`. */
export type EntryKey = `${EntryType}:${string}`

/** A known year has `min === max`, an approximate year is the range it lies in. */
export type YearRange = { min: number; max: number }

export type SequenceRelation = {
  relation: TemporalRelationKind
  /** `null` if the target no longer exists. */
  target: EntryKey | null
}

export type SequenceEntry = {
  key: EntryKey
  id: string
  type: EntryType
  name: string
  /** `undefined` means unknown. For an event, start and end are the same year. */
  start?: YearRange
  end?: YearRange
  /** Has no end yet. `end` is ignored if this is set. */
  ongoing: boolean
  relations: SequenceRelation[]
}

/** One stated relation, read as "`entry` is `relation` `target`". */
export type RelationStatement = {
  entry: EntryKey
  relation: TemporalRelationKind
  target: EntryKey
}

export type Contradiction = {
  /** The entries involved, without duplicates. */
  entries: EntryKey[]
  /** The relations that cannot all be true together with the known years. */
  relations: RelationStatement[]
}

export type SequencePosition = { x: number; width: number }

export type SequenceLayout = {
  positions: Map<EntryKey, SequencePosition>
  /** Right edge of the last entry. */
  width: number
}

export type SequenceLayoutOptions = {
  /** Width in px the label of an entry needs. An entry is never narrower. */
  measure: (entry: SequenceEntry) => number
  /** Space in px between an entry and one that comes after it. */
  gap: number
  /** Distance in px between two consecutive starts, so their order stays visible. */
  stagger: number
}
