import type { CollectionBeforeDeleteHook } from 'payload'

import { revalidateSidebarBeforeDelete } from '@/collections/hooks/revalidateSidebar'
import type { Event, Person, Time } from '@/payload-types'
import { type EntryType, toEntryKey, toSequenceEntry } from '@/utils/sequence'

import { lockTemporalOrder } from './lockTemporalOrder'

const ENTRY_TYPES: EntryType[] = ['person', 'time', 'event']

/**
 * Removes the temporal relations of other entries that point to the deleted one. The database
 * would only clear their target and leave the row behind. Writes through the database layer, which
 * stays in the transaction and skips validation and the search index.
 */
export const removeRelationsToEntry: CollectionBeforeDeleteHook = async (args) => {
  const { collection, id, req } = args
  const { db } = req.payload
  const deletedKey = toEntryKey(collection.slug as EntryType, id)
  await lockTemporalOrder(req)
  await revalidateSidebarBeforeDelete(args)

  for (const type of ENTRY_TYPES) {
    const { docs } = await db.find<Person | Time | Event>({
      collection: type,
      limit: 0,
      pagination: false,
      req,
      where: {
        'temporalRelations.target': { equals: { relationTo: collection.slug, value: id } },
      },
    })

    for (const doc of docs) {
      const temporalRelations = (doc.temporalRelations ?? []).filter((row) =>
        toSequenceEntry(type, { temporalRelations: [row] }).relations.every(
          ({ target }) => target !== deletedKey,
        ),
      )
      await db.updateOne({
        collection: type,
        data: { temporalRelations },
        id: doc.id,
        req,
        returning: false,
      })
    }
  }
}
