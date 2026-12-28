#!/usr/bin/env tsx
/**
 * Fills an empty, disposable database with a few made-up entries, so the browser tests check pages
 * with content. CI runs it after the migrations and before the build:
 *
 *   TEST_POSTGRES_URL=postgres://…@127.0.0.1:5434/<not "timeline"> pnpm db:seed:test
 *
 * Refuses to run on a remote database, on `timeline`, or on a database that already has entries.
 */
// Checks TEST_POSTGRES_URL and turns Algolia off. Must run before the Payload config is loaded.
import '../tests/integration/setup'

import type { Event, Person } from '@/payload-types'
import type { EntryType } from '@/utils/sequence'

type Names = { de: string; en: string }
type EntryData = Partial<
  Omit<Person & Pick<Event, 'year'>, 'id' | 'name' | 'createdAt' | 'updatedAt'>
>

const main = async () => {
  const { getPayload } = await import('payload')
  const config = (await import('../src/payload.config')).default
  const payload = await getPayload({ config })

  const counts = await Promise.all(
    (['person', 'time', 'event'] as const).map((collection) => payload.count({ collection })),
  )
  if (counts.some(({ totalDocs }) => totalDocs > 0)) {
    throw new Error('The database already has entries. Nothing was added.')
  }

  const create = async (type: EntryType, names: Names, data: EntryData) => {
    const { id } = await payload.create({
      collection: type,
      locale: 'de',
      data: { ...data, name: names.de } as Person,
    })
    await payload.update({ collection: type, id, locale: 'en', data: { name: names.en } })
    return { relationTo: type, value: id }
  }

  // The browser tests select the first entry of the sequence, which is this one. The journey below
  // relates to it, so the selected, related and dimmed looks are all on the page.
  const kingdom = await create(
    'time',
    { de: 'Königreich', en: 'Kingdom' },
    { startYear: -1100, endYear: -600 },
  )
  // Unknown end
  await create('time', { de: 'Wiederaufbau', en: 'Rebuilding' }, { startYear: -537 })
  await create('time', { de: 'Neuzeit', en: 'Modern age' }, { startYear: 1500, ongoing: true })

  // Approximate years
  const ben = await create(
    'person',
    { de: 'Ben', en: 'Ben' },
    { gender: 'male', startYear: -900, startBlurriness: 20, endYear: -830, endBlurriness: 10 },
  )
  await create(
    'person',
    { de: 'David', en: 'David' },
    { gender: 'male', startYear: 1990, ongoing: true },
  )

  await create('event', { de: 'Einweihung', en: 'Inauguration' }, { year: -1000 })
  await create('event', { de: 'Entdeckung', en: 'Discovery' }, { year: 1900 })

  // Without years: placed directly, placed through a chain, and not placed at all
  await create(
    'event',
    { de: 'Reise', en: 'Journey' },
    { temporalRelations: [{ relation: 'while', target: kingdom }] },
  )
  const clara = await create(
    'person',
    { de: 'Clara', en: 'Clara' },
    { gender: 'female', temporalRelations: [{ relation: 'after', target: ben }] },
  )
  await create(
    'event',
    { de: 'Brief', en: 'Letter' },
    { temporalRelations: [{ relation: 'after', target: clara }] },
  )
  await create('person', { de: 'Emil', en: 'Emil' }, { gender: 'male' })

  console.info('✅ Sample entries added.')
  process.exit(0)
}

main().catch((error: unknown) => {
  console.error('❌ Fatal error:', error)
  process.exit(1)
})
