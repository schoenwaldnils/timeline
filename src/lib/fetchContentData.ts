'use server'

import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'

import type { AlgoliaIndex } from '@/@types/algolia.d'
import type { FormatedData } from '@/@types/Data.d'
import { i18n, type Locale } from '@/i18n-config'
import { sidebarCacheTag } from '@/lib/sidebarCache'
import { formatEvent, formatPerson, formatTime } from '@/utils/objectFormating/formatData'
import { toInverseRelations } from '@/utils/objectFormating/temporalRelations'
import { toEntryKey } from '@/utils/sequence'

/** Find the relations other entries store about this one. */
const fetchInverseRelations = async (
  payload: Payload,
  type: AlgoliaIndex,
  id: number,
  locale: Locale,
) => {
  const query = {
    locale,
    depth: 0,
    pagination: false,
    where: { 'temporalRelations.target': { equals: { relationTo: type, value: id } } },
    // `temporalRelations: true` would silently drop `target`.
    select: { name: true, temporalRelations: { relation: true, target: true } },
  } as const

  const [person, time, event] = await Promise.all([
    payload.find({ collection: 'person', ...query }),
    payload.find({ collection: 'time', ...query }),
    payload.find({ collection: 'event', ...query }),
  ])

  return toInverseRelations({ person: person.docs, time: time.docs, event: event.docs }, type, id)
}

/**
 * Fetch and format a single person/time/event for the sidebar from the Payload
 * local API. For persons it also resolves parents via the reverse `children`
 * relationship (the persons whose `children` include this id).
 */
const loadContentData = async <T extends AlgoliaIndex>(
  type: T,
  id: number,
  locale: Locale,
): Promise<FormatedData<T>> => {
  const payload = await getPayload({ config })

  switch (type) {
    case 'person': {
      const doc = await payload.findByID({
        collection: 'person',
        id,
        locale,
        depth: 1,
        disableErrors: true,
      })
      if (!doc) throw new SidebarEntryNotFound()

      const [parents, inverse] = await Promise.all([
        payload.find({
          collection: 'person',
          locale,
          depth: 0,
          limit: 100,
          where: { children: { contains: id } },
        }),
        fetchInverseRelations(payload, type, doc.id, locale),
      ])

      return formatPerson(doc, parents.docs, inverse) as FormatedData<T>
    }

    case 'time': {
      const doc = await payload.findByID({
        collection: 'time',
        id,
        locale,
        depth: 1,
        disableErrors: true,
      })
      if (!doc) throw new SidebarEntryNotFound()

      const inverse = await fetchInverseRelations(payload, type, doc.id, locale)

      return formatTime(doc, inverse) as FormatedData<T>
    }

    case 'event': {
      const doc = await payload.findByID({
        collection: 'event',
        id,
        locale,
        depth: 1,
        disableErrors: true,
      })
      if (!doc) throw new SidebarEntryNotFound()

      const inverse = await fetchInverseRelations(payload, type, doc.id, locale)

      return formatEvent(doc, inverse) as FormatedData<T>
    }

    default:
      throw new SidebarEntryNotFound()
  }
}

class SidebarEntryNotFound extends Error {}

export const fetchContentData = async <T extends AlgoliaIndex>(
  type: T,
  id: string,
  locale: Locale,
): Promise<FormatedData<T> | null> => {
  if (
    (type !== 'person' && type !== 'time' && type !== 'event') ||
    typeof id !== 'string' ||
    !/^\d+$/.test(id) ||
    !i18n.locales.includes(locale)
  ) {
    return null
  }

  const entryId = Number(id)
  if (!Number.isSafeInteger(entryId) || entryId <= 0) return null

  const loadCachedContent = unstable_cache(loadContentData<T>, ['sidebar-content-v1'], {
    tags: [sidebarCacheTag(toEntryKey(type, entryId))],
    // Refresh eventually for direct database writes and scripts run outside Next.js.
    revalidate: 3600,
  })

  try {
    return await loadCachedContent(type, entryId, locale)
  } catch (error) {
    if (error instanceof SidebarEntryNotFound) return null
    throw error
  }
}
