import type { CollectionBeforeChangeHook, ValidationFieldError } from 'payload'
import { toWords, ValidationError } from 'payload'

import { describeContradiction } from '@/lib/sequenceContradictionText'
import { getDefaultLocale, loadSequenceEntries, resolveEntryName } from '@/lib/sequenceEntries'
import type { Event, Person, Time } from '@/payload-types'
import {
  type Contradiction,
  type EntryKey,
  type EntryType,
  findContradictionOf,
  type SequenceRelation,
  toEntryKey,
  toSequenceEntry,
} from '@/utils/sequence'
import type { SequenceSource } from '@/utils/sequence/toSequenceEntry'

import { isOngoingWithEnd, startsAfterEnd } from '../fields/years'
import { lockTemporalOrder } from './lockTemporalOrder'

const FIELD = 'temporalRelations'

const YEAR_FIELDS = [
  'year',
  'startYear',
  'startBlurriness',
  'endYear',
  'endBlurriness',
  'ongoing',
] as const

/** `index` is the position in the form, where half-filled rows count as well. */
type Row = SequenceRelation & { index: number }

const rowsOf = (type: EntryType, { temporalRelations }: SequenceSource): Row[] =>
  (temporalRelations ?? []).flatMap((row, index) =>
    toSequenceEntry(type, { temporalRelations: [row] }).relations.map((relation) => ({
      ...relation,
      index,
    })),
  )

const isSameRelation = (a: SequenceRelation, b: SequenceRelation): boolean =>
  a.relation === b.relation && a.target === b.target

/** An empty year is not the year 0, but an empty range or checkbox is the same as 0 or off. */
const changedYearFields = (before: SequenceSource, after: SequenceSource) =>
  YEAR_FIELDS.filter((name) =>
    name === 'year' || name === 'startYear' || name === 'endYear'
      ? (before[name] ?? null) !== (after[name] ?? null)
      : (before[name] || false) !== (after[name] || false),
  )

const rowError = (index: number, message: string): ValidationFieldError => ({
  label: `Temporal relation ${index + 1}`,
  message,
  path: `${FIELD}.${index}.target`,
})

/** A relation to the entry itself, or a second one to the same target. */
const findRowErrors = (rows: Row[], key: EntryKey): ValidationFieldError[] =>
  rows.flatMap(({ index, target }, position) => {
    if (target === null) return []
    if (target === key) return [rowError(index, 'An entry cannot relate to itself')]
    return rows.slice(0, position).some((row) => row.target === target)
      ? [rowError(index, 'There is already a temporal relation to this entry')]
      : []
  })

/** Puts the message on what was changed, so the editor finds the cause. */
const locateError = (
  { relations }: Contradiction,
  message: string,
  change: {
    key: EntryKey
    rows: Row[]
    changedRows: Row[]
    changedYears: (typeof YEAR_FIELDS)[number][]
  },
): ValidationFieldError[] => {
  const isInvolved = (row: Row) =>
    relations.some((statement) => statement.entry === change.key && isSameRelation(statement, row))

  const changedRows = change.changedRows.filter(isInvolved)
  if (changedRows.length > 0) return changedRows.map(({ index }) => rowError(index, message))

  if (change.changedYears.length > 0) {
    return change.changedYears.map((path) => ({ label: toWords(path), message, path }))
  }

  // Only rows outside of the contradiction were changed or removed, and it was there before.
  const row = change.rows.find(isInvolved)
  return row ? [rowError(row.index, message)] : [{ label: toWords(FIELD), message, path: FIELD }]
}

/**
 * Blocks saving an entry that takes part in a contradiction. Edits that do not affect the order
 * pass without a check, and so do contradictions the entry is not part of.
 */
export const validateTemporalOrder: CollectionBeforeChangeHook<Person | Time | Event> = async ({
  collection,
  data,
  operation,
  originalDoc,
  req,
}) => {
  const type = collection.slug as EntryType
  const after = data as SequenceSource
  // For a new entry, `originalDoc` is empty or the entry it was duplicated from.
  const before = operation === 'update' ? ((originalDoc ?? {}) as SequenceSource) : {}

  const rows = rowsOf(type, after)
  const rowsBefore = rowsOf(type, before)
  const changedRows = rows.filter((row) => !rowsBefore.some((old) => isSameRelation(old, row)))
  const relationsChanged = changedRows.length > 0 || rows.length !== rowsBefore.length
  const changedYears = changedYearFields(before, after)

  if (!relationsChanged && changedYears.length === 0) return data

  const id = before.id ?? 'new'
  const key = toEntryKey(type, id)

  const fail = (errors: ValidationFieldError[]) => {
    throw new ValidationError({ collection: collection.slug, errors, req }, req.t)
  }

  if (relationsChanged) {
    const rowErrors = findRowErrors(rows, key)
    if (rowErrors.length > 0) fail(rowErrors)
  }

  // The year fields reject these themselves, right after this hook and with a clearer message.
  if (startsAfterEnd(after) || isOngoingWithEnd(after)) return data

  // No other entry can point to one that does not exist yet.
  if (operation === 'create' && rows.length === 0) return data

  await lockTemporalOrder(req)

  const { payload, locale } = req
  const name = resolveEntryName(data.name, [locale, getDefaultLocale(payload)])
  const others = await loadSequenceEntries({ payload, req, locale })
  const entries = [
    ...others.filter((entry) => entry.key !== key),
    toSequenceEntry(type, { ...after, id, name }),
  ]

  const contradiction = findContradictionOf(entries, key)
  if (contradiction) {
    const message = `Contradiction: ${describeContradiction(contradiction, entries)}`
    fail(locateError(contradiction, message, { key, rows, changedRows, changedYears }))
  }

  return data
}
