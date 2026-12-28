import { revalidateTag } from 'next/cache'
import { after } from 'next/server'
import type { CollectionAfterChangeHook, CollectionBeforeDeleteHook, PayloadRequest } from 'payload'

import { sidebarCacheTag } from '@/lib/sidebarCache'
import type { Event, Media, Person, Time } from '@/payload-types'
import { type EntryKey, type EntryType, toEntryKey, toSequenceEntry } from '@/utils/sequence'

const ENTRY_TYPES = ['person', 'time', 'event'] as const
type Entry = Event | Person | Time

const outgoingSidebarKeys = (type: EntryType, doc: Entry): EntryKey[] => [
  ...toSequenceEntry(type, doc).relations.flatMap(({ target }) => (target ? [target] : [])),
  ...('gender' in doc
    ? (doc.children ?? []).map((child) =>
        toEntryKey('person', typeof child === 'object' ? child.id : child),
      )
    : []),
]

const findReferencingSidebars = async (
  type: EntryType | 'media',
  id: number,
  req: PayloadRequest,
): Promise<EntryKey[]> => {
  const keys: EntryKey[] = []
  const temporalTarget = {
    'temporalRelations.target': { equals: { relationTo: type, value: id } },
  }
  for (const collection of ENTRY_TYPES) {
    const { docs } = await req.payload.find({
      collection,
      req,
      depth: 0,
      pagination: false,
      select: { name: true },
      where:
        type === 'media'
          ? { image: { equals: id } }
          : type === 'person' && collection === 'person'
            ? { or: [temporalTarget, { spouse: { contains: id } }, { children: { contains: id } }] }
            : temporalTarget,
    })
    keys.push(...docs.map((doc) => toEntryKey(collection, doc.id)))
  }
  return keys
}

const revalidateSidebars = (keys: EntryKey[]) => {
  if (keys.length === 0) return

  try {
    after(() => {
      // Expire the entries after Payload's transaction has finished.
      for (const key of new Set(keys)) {
        revalidateTag(sidebarCacheTag(key), { expire: 0 })
      }
    })
  } catch (error) {
    // Payload can also run in CLI scripts and tests without a Next.js request.
    if (!(error instanceof Error && error.message.includes('called outside a request scope'))) {
      throw error
    }
  }
}

export const revalidateSidebarAfterChange: CollectionAfterChangeHook<Entry> = async ({
  collection,
  doc,
  previousDoc,
  req,
}) => {
  const type = collection.slug as EntryType

  // Read the full document because write requests can return a partial selection.
  const current = await req.payload.findByID({ collection: type, id: doc.id, depth: 0, req })
  const outgoing = outgoingSidebarKeys(type, current)
  const previousOutgoing = previousDoc ? outgoingSidebarKeys(type, previousDoc) : []
  const referencing = await findReferencingSidebars(type, doc.id, req)

  revalidateSidebars([toEntryKey(type, doc.id), ...outgoing, ...previousOutgoing, ...referencing])
  return doc
}

export const revalidateSidebarBeforeDelete: CollectionBeforeDeleteHook = async ({
  collection,
  id,
  req,
}) => {
  const type = collection.slug as EntryType | 'media'
  const entryId = Number(id)
  // Collect dependencies before Payload and the temporal cleanup remove the links.
  const referencing = await findReferencingSidebars(type, entryId, req)
  if (type === 'media') {
    revalidateSidebars(referencing)
    return
  }

  const doc = await req.payload.findByID({
    collection: type,
    id,
    depth: 0,
    disableErrors: true,
    req,
  })
  const outgoing = doc ? outgoingSidebarKeys(type, doc) : []
  revalidateSidebars([toEntryKey(type, entryId), ...outgoing, ...referencing])
}

export const revalidateMediaSidebars: CollectionAfterChangeHook<Media> = async ({ doc, req }) => {
  revalidateSidebars(await findReferencingSidebars('media', doc.id, req))
  return doc
}
