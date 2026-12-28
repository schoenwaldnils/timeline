import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import type { AlgoliaIndex } from '@/@types/algolia.d'
import type { FormatedData } from '@/@types/Data.d'
import { i18n, type Locale } from '@/i18n-config'
import { cacheContent } from '@/lib/contentCache'
import { sidebarCacheTag, sidebarEntryTypes } from '@/lib/sidebarCache'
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
const loadContentData = async (
  type: AlgoliaIndex,
  id: number,
  locale: Locale,
): Promise<FormatedData<AlgoliaIndex> | null> => {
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
      if (!doc) return null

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

      return formatPerson(doc, parents.docs, inverse)
    }

    case 'time': {
      const doc = await payload.findByID({
        collection: 'time',
        id,
        locale,
        depth: 1,
        disableErrors: true,
      })
      if (!doc) return null

      const inverse = await fetchInverseRelations(payload, type, doc.id, locale)

      return formatTime(doc, inverse)
    }

    case 'event': {
      const doc = await payload.findByID({
        collection: 'event',
        id,
        locale,
        depth: 1,
        disableErrors: true,
      })
      if (!doc) return null

      const inverse = await fetchInverseRelations(payload, type, doc.id, locale)

      return formatEvent(doc, inverse)
    }
  }
}

export const fetchContentData = async (
  type: string,
  id: string,
  locale: string,
): Promise<FormatedData<AlgoliaIndex> | null> => {
  const entryType = sidebarEntryTypes.find((validType) => validType === type)
  const entryLocale = i18n.locales.find((validLocale) => validLocale === locale)
  if (!entryType || !entryLocale || !/^[1-9]\d*$/.test(id)) return null

  const entryId = Number(id)
  if (!Number.isSafeInteger(entryId)) return null

  const loadCachedContent = cacheContent('sidebar-content', loadContentData, [
    sidebarCacheTag(toEntryKey(entryType, entryId)),
  ])

  return loadCachedContent(entryType, entryId, entryLocale)
}
