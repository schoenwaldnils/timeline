import type { Payload, PayloadRequest } from 'payload'

import { type EntryType, type SequenceEntry, toSequenceEntry } from '@/utils/sequence'
import type { SequenceSource } from '@/utils/sequence/toSequenceEntry'

const RELATIONS = { temporalRelations: { relation: true, target: true } } as const

const SPAN = { name: true, startYear: true, endYear: true, ongoing: true, ...RELATIONS } as const

/** Only what the order depends on, per collection. */
const SELECT = {
  person: { ...SPAN, startBlurriness: true, endBlurriness: true },
  time: SPAN,
  event: { name: true, year: true, ...RELATIONS },
} as const

const ENTRY_TYPES: EntryType[] = ['person', 'time', 'event']

/** The database layer returns localized names as `{ de, en }`. Prefers the given locales in order. */
export const resolveEntryName = (
  name: unknown,
  locales: (string | null | undefined)[],
): string | undefined => {
  if (typeof name === 'string') return name
  if (typeof name !== 'object' || name === null) return undefined

  const names = name as Record<string, unknown>
  return [...locales.map((locale) => (locale ? names[locale] : undefined)), ...Object.values(names)]
    .filter((candidate) => typeof candidate === 'string')
    .find((candidate) => candidate !== '')
}

export const getDefaultLocale = (payload: Payload): string | undefined =>
  payload.config.localization ? payload.config.localization.defaultLocale : undefined

type LoadOptions = {
  payload: Payload
  /** Pass it inside a hook, so the entries are read in the same transaction. */
  req?: PayloadRequest
  locale?: string | null
}

/**
 * Every person, time and event with the fields the order depends on. Reads through the database
 * layer, because `payload.find({ req })` changes the request it is given.
 */
export const loadSequenceEntries = async ({
  payload,
  req,
  locale,
}: LoadOptions): Promise<SequenceEntry[]> => {
  const locales = [locale, getDefaultLocale(payload)]
  const entries: SequenceEntry[] = []

  // One after the other: inside a transaction, all queries share a single connection.
  for (const type of ENTRY_TYPES) {
    const { docs } = await payload.db.find<SequenceSource & { name?: unknown }>({
      collection: type,
      limit: 0,
      pagination: false,
      req,
      select: SELECT[type],
    })
    entries.push(
      ...docs.map((doc) =>
        toSequenceEntry(type, { ...doc, name: resolveEntryName(doc.name, locales) }),
      ),
    )
  }

  return entries
}
