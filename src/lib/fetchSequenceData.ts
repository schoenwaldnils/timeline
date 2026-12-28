import config from '@payload-config'
import { getPayload } from 'payload'

import type { Locale } from '@/i18n-config'
import { cacheContent } from '@/lib/contentCache'
import { findConnectedKeys, type SequenceEntry, toSequenceEntry } from '@/utils/sequence'

/**
 * Fetch the entries the Sequence shows, straight from the Payload local API: all with a year, and
 * those connected to one through temporal relations. The others have no place in the order, so they
 * are dropped here and never sent to the client.
 */
export const fetchSequenceData = cacheContent(
  'sequence',
  async (locale: Locale): Promise<SequenceEntry[]> => {
    const payload = await getPayload({ config })

    // Every entry is needed to follow the relations, so the result must not be cut off.
    const options = { locale, depth: 0, limit: 0, pagination: false } as const
    const spanFields = {
      name: true,
      startYear: true,
      endYear: true,
      ongoing: true,
      // The subfields are named because `true` alone would leave out `target`.
      temporalRelations: { relation: true, target: true },
    } as const

    const [persons, times, events] = await Promise.all([
      payload.find({
        ...options,
        collection: 'person',
        sort: ['startYear', 'name'],
        select: { ...spanFields, startBlurriness: true, endBlurriness: true },
      }),
      payload.find({
        ...options,
        collection: 'time',
        sort: ['startYear', 'name'],
        select: spanFields,
      }),
      payload.find({
        ...options,
        collection: 'event',
        sort: ['year', 'name'],
        select: { name: true, year: true, temporalRelations: spanFields.temporalRelations },
      }),
    ])

    const entries = [
      ...times.docs.map((doc) => toSequenceEntry('time', doc)),
      ...events.docs.map((doc) => toSequenceEntry('event', doc)),
      ...persons.docs.map((doc) => toSequenceEntry('person', doc)),
    ]
    const connected = findConnectedKeys(entries)

    return entries.filter(({ key }) => connected.has(key))
  },
)
