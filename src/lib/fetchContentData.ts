'use server'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import type { AlgoliaIndex } from '@/@types/algolia.d'
import type { FormatedData } from '@/@types/Data.d'
import type { Locale } from '@/i18n-config'
import { formatEvent, formatPerson, formatTime } from '@/utils/objectFormating/formatData'
import { toInverseRelations } from '@/utils/objectFormating/temporalRelations'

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
export const fetchContentData = async <T extends AlgoliaIndex>(
  type: T,
  id: string,
  locale: Locale,
): Promise<FormatedData<T> | null> => {
  const payload = await getPayload({ config })

  switch (type) {
    case 'person': {
      const doc = await payload
        .findByID({ collection: 'person', id, locale, depth: 1 })
        .catch(() => null)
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

      return formatPerson(doc, parents.docs, inverse) as FormatedData<T>
    }

    case 'time': {
      const doc = await payload
        .findByID({ collection: 'time', id, locale, depth: 1 })
        .catch(() => null)
      if (!doc) return null

      const inverse = await fetchInverseRelations(payload, type, doc.id, locale)

      return formatTime(doc, inverse) as FormatedData<T>
    }

    case 'event': {
      const doc = await payload
        .findByID({ collection: 'event', id, locale, depth: 1 })
        .catch(() => null)
      if (!doc) return null

      const inverse = await fetchInverseRelations(payload, type, doc.id, locale)

      return formatEvent(doc, inverse) as FormatedData<T>
    }

    default:
      return null
  }
}
