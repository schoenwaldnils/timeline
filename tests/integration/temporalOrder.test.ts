import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import type { Event } from '@/payload-types'

import { createEntryTools, type EntryTools, relation, validationErrorsOf } from './entries'

let tools: EntryTools

beforeAll(async () => {
  tools = await createEntryTools()
})

afterEach(() => tools.cleanUp())

afterAll(() => tools.payload.destroy())

describe('saving an entry that takes part in a contradiction', () => {
  it('blocks a circle over three collections and names the entries', async () => {
    const person = await tools.create('person', 'Person')
    const time = await tools.create('time', 'Time', {
      temporalRelations: [relation('after', person)],
    })
    const event = await tools.create('event', 'Event', {
      temporalRelations: [relation('after', time)],
    })

    const errors = await validationErrorsOf(
      tools.update(person, { temporalRelations: [relation('after', event)] }),
    )

    expect(errors).toHaveLength(1)
    expect(errors[0].path).toBe('temporalRelations.0.target')
    expect(errors[0].message).toMatch(/^Contradiction: /)
    expect(errors[0].message).toContain(`"${person.name}" is after "${event.name}"`)
    expect(errors[0].message).toContain(`"${event.name}" is after "${time.name}"`)
    expect(errors[0].message).toContain(`"${time.name}" is after "${person.name}"`)
    expect(await tools.targetsOf(person)).toEqual([])
  })

  it('puts the error on the added row and not on the ones before it', async () => {
    const unrelated = await tools.create('event', 'Unrelated')
    const target = await tools.create('event', 'Target')
    const entry = await tools.create('event', 'Entry', {
      temporalRelations: [relation('before', unrelated)],
    })
    await tools.update(target, { temporalRelations: [relation('after', entry)] })

    const errors = await validationErrorsOf(
      tools.update(entry, {
        temporalRelations: [relation('before', unrelated), relation('after', target)],
      }),
    )

    expect(errors.map(({ path }) => path)).toEqual(['temporalRelations.1.target'])
  })

  it('blocks creating an entry between two others in the wrong order', async () => {
    const later = await tools.create('event', 'Later', { year: 200 })
    const earlier = await tools.create('event', 'Earlier', { year: 100 })

    const errors = await validationErrorsOf(
      tools.create('person', 'New', {
        temporalRelations: [relation('after', later), relation('before', earlier)],
      }),
    )

    expect(errors.map(({ path }) => path)).toEqual([
      'temporalRelations.0.target',
      'temporalRelations.1.target',
    ])
    expect(errors[0].message).toContain(`"${later.name}" is in 200`)
    expect(errors[0].message).toContain(`"${earlier.name}" is in 100`)
  })

  it('blocks a year change on the target and puts the error on the year', async () => {
    const time = await tools.create('time', 'Time', { startYear: 100, endYear: 200 })
    const event = await tools.create('event', 'Event', {
      year: 250,
      temporalRelations: [relation('after', time)],
    })

    const errors = await validationErrorsOf(tools.update(time, { endYear: 260 }))

    expect(errors.map(({ path }) => path)).toEqual(['endYear'])
    expect(errors[0].message).toContain(`"${event.name}" is after "${time.name}"`)
    expect(errors[0].message).toContain(`"${time.name}" starts in 100 and ends in 260`)
    expect(errors[0].message).toContain(`"${event.name}" is in 250`)
    expect(await tools.read(time)).toMatchObject({ endYear: 200 })
  })

  it('allows a year change up to a shared year', async () => {
    const time = await tools.create('time', 'Time', { startYear: 100, endYear: 200 })
    await tools.create('event', 'Event', {
      year: 250,
      temporalRelations: [relation('after', time)],
    })

    await expect(tools.update(time, { endYear: 250 })).resolves.toMatchObject({ endYear: 250 })
  })

  it('blocks removing the range that made an approximate year possible', async () => {
    const person = await tools.create('person', 'Person', { endYear: 210, endBlurriness: 20 })
    await tools.create('event', 'Event', {
      year: 200,
      temporalRelations: [relation('after', person)],
    })

    const errors = await validationErrorsOf(tools.update(person, { endBlurriness: 0 }))

    expect(errors.map(({ path }) => path)).toEqual(['endBlurriness'])
  })

  it('blocks a relation after an ongoing entry', async () => {
    const time = await tools.create('time', 'Time', { ongoing: true })
    const event = await tools.create('event', 'Event')

    const errors = await validationErrorsOf(
      tools.update(event, { temporalRelations: [relation('after', time)] }),
    )

    expect(errors.map(({ path }) => path)).toEqual(['temporalRelations.0.target'])
    expect(errors[0].message).toContain(`"${time.name}" is ongoing`)
  })

  it('blocks marking an entry as ongoing if another one comes after it', async () => {
    const time = await tools.create('time', 'Time')
    await tools.create('event', 'Event', { temporalRelations: [relation('after', time)] })

    const errors = await validationErrorsOf(tools.update(time, { ongoing: true }))

    expect(errors.map(({ path }) => path)).toEqual(['ongoing'])
  })

  it('allows two entries one after the other that both overlap a third', async () => {
    const period = await tools.create('time', 'Period')
    const first = await tools.create('person', 'First', {
      temporalRelations: [relation('while', period)],
    })

    const second = await tools.create('person', 'Second', {
      temporalRelations: [relation('while', period), relation('after', first)],
    })

    expect(await tools.targetsOf(second)).toEqual([
      `while time:${period.id}`,
      `after person:${first.id}`,
    ])
  })

  it('checks a duplicate as an entry of its own', async () => {
    const target = await tools.create('time', 'Target')
    const event = await tools.create('event', 'Event', {
      temporalRelations: [relation('after', target)],
    })

    const duplicate = await tools.payload.create({
      collection: 'event',
      data: { name: `${event.name} (copy)` },
      duplicateFromID: event.id,
      locale: 'de',
    })
    const ref = { type: 'event', id: duplicate.id, name: duplicate.name } as const

    expect(await tools.targetsOf(ref)).toEqual([`after time:${target.id}`])
    await tools.payload.delete({ collection: 'event', id: duplicate.id })
  })

  it('allows an entry with neither a year nor a relation', async () => {
    const event = await tools.create('event', 'Event')
    expect((await tools.read(event)).temporalRelations).toEqual([])
  })
})

describe('an existing contradiction', () => {
  const createContradiction = async () => {
    const first = await tools.create('event', 'Old first')
    const second = await tools.create('event', 'Old second')
    await tools.forceRelations(first, [relation('after', second)])
    await tools.forceRelations(second, [relation('after', first)])
    return { first, second }
  }

  it('does not block an unrelated entry', async () => {
    await createContradiction()
    const target = await tools.create('event', 'Target', { year: 100 })
    const entry = await tools.create('event', 'Entry')

    await tools.update(entry, { temporalRelations: [relation('after', target)] })

    expect(await tools.targetsOf(entry)).toEqual([`after event:${target.id}`])
  })

  it('does not block an edit of its own entries that leaves the order alone', async () => {
    const { first, second } = await createContradiction()

    await tools.update(first, { wolLink: 'https://example.com' })

    expect(await tools.read(first)).toMatchObject({ wolLink: 'https://example.com' })
    expect(await tools.targetsOf(first)).toEqual([`after event:${second.id}`])
  })

  it('can be resolved by removing a relation', async () => {
    const { first } = await createContradiction()

    await tools.update(first, { temporalRelations: [] })

    expect(await tools.targetsOf(first)).toEqual([])
  })
})

describe('years and relations that are wrong on their own', () => {
  it('rejects a time that starts after its end', async () => {
    const errors = await validationErrorsOf(
      tools.create('time', 'Time', { startYear: 200, endYear: 100 }),
    )

    expect(errors).toEqual([
      { message: 'Start year cannot be after end year', path: 'startYear' },
      { message: 'End year cannot be before start year', path: 'endYear' },
    ])
  })

  it.each(['time', 'person'] as const)('rejects an ongoing %s with an end year', async (type) => {
    const entry = await tools.create(type, 'Entry', { startYear: 100, endYear: 200 })

    const errors = await validationErrorsOf(tools.update(entry, { ongoing: true }))

    expect(errors.map(({ path }) => path).sort()).toEqual(['endYear', 'ongoing'])
  })

  it('rejects a relation to the entry itself', async () => {
    const event = await tools.create('event', 'Event')

    const errors = await validationErrorsOf(
      tools.update(event, { temporalRelations: [relation('while', event)] }),
    )

    expect(errors).toEqual([
      { message: 'An entry cannot relate to itself', path: 'temporalRelations.0.target' },
    ])
  })

  it('rejects a second relation to the same target', async () => {
    const target = await tools.create('time', 'Target')
    const event = await tools.create('event', 'Event')

    const errors = await validationErrorsOf(
      tools.update(event, {
        temporalRelations: [relation('while', target), relation('after', target)],
      }),
    )

    expect(errors).toEqual([
      {
        message: 'There is already a temporal relation to this entry',
        path: 'temporalRelations.1.target',
      },
    ])
  })

  it('reports half-filled rows as required fields', async () => {
    const target = await tools.create('time', 'Target')
    const event = await tools.create('event', 'Event')
    const rows = [{ relation: 'after' }, { target: { relationTo: 'time', value: target.id } }]

    const errors = await validationErrorsOf(
      tools.update(event, { temporalRelations: rows as unknown as Event['temporalRelations'] }),
    )

    expect(errors.map(({ path }) => path)).toEqual([
      'temporalRelations.0.target',
      'temporalRelations.1.relation',
    ])
  })
})

describe('several entries at once', () => {
  it('lets exactly one of two concurrent saves succeed', async () => {
    for (let round = 0; round < 5; round += 1) {
      // Two halves of a circle. The saves touch no common entry, so only the check can stop them.
      const first = await tools.create('person', `First ${round}`)
      const second = await tools.create('time', `Second ${round}`)
      const afterFirst = await tools.create('event', `After first ${round}`, {
        temporalRelations: [relation('after', first)],
      })
      const afterSecond = await tools.create('event', `After second ${round}`, {
        temporalRelations: [relation('after', second)],
      })

      const results = await Promise.allSettled([
        tools.update(first, { temporalRelations: [relation('after', afterSecond)] }),
        tools.update(second, { temporalRelations: [relation('after', afterFirst)] }),
      ])

      const rejected = results.filter((result) => result.status === 'rejected')
      expect(rejected).toHaveLength(1)
      const errors = await validationErrorsOf(Promise.reject(rejected[0].reason as Error))
      expect(errors.map(({ path }) => path)).toEqual(['temporalRelations.0.target'])
      const saved = [...(await tools.targetsOf(first)), ...(await tools.targetsOf(second))]
      expect(saved).toHaveLength(1)
    }
  })

  it.each(['person', 'time', 'event'] as const)('turns off bulk changes for %s', async (type) => {
    // No entry matches, so nothing would happen even if bulk changes were allowed.
    const bulk = { collection: type, overrideAccess: false, where: { id: { equals: -1 } } } as const

    await expect(tools.payload.update({ ...bulk, data: {} })).rejects.toThrow(/bulk/i)
    await expect(tools.payload.delete(bulk)).rejects.toThrow(/bulk/i)
  })
})

describe('deleting an entry', () => {
  it('removes the relations to it and leaves everything else intact', async () => {
    const deleted = await tools.create('time', 'Deleted')
    const kept = await tools.create('event', 'Kept', { year: 100 })
    const spouse = await tools.create('person', 'Spouse')
    const several = await tools.create('person', 'Several', {
      spouse: [spouse.id],
      startYear: 50,
      temporalRelations: [
        relation('while', kept),
        relation('before', deleted),
        relation('while', spouse),
      ],
    })
    await tools.payload.update({
      collection: 'person',
      id: several.id,
      data: { name: `${several.name} (en)` },
      locale: 'en',
    })
    const single = await tools.create('event', 'Single', {
      temporalRelations: [relation('after', deleted)],
    })

    await tools.remove(deleted)

    expect(await tools.targetsOf(single)).toEqual([])
    expect(await tools.targetsOf(several)).toEqual([
      `while event:${kept.id}`,
      `while person:${spouse.id}`,
    ])
    const {
      name,
      spouse: spouses,
      startYear,
    } = await tools.payload.findByID({
      collection: 'person',
      id: several.id,
      depth: 0,
      locale: 'all',
    })
    expect(name).toEqual({ de: several.name, en: `${several.name} (en)` })
    expect(spouses).toEqual([spouse.id])
    expect(startYear).toBe(50)
  })

  it('keeps relations to an entry with the same id in another collection', async () => {
    const event = await tools.create('event', 'Event')
    const person = await tools.create('person', 'Person', {
      temporalRelations: [relation('after', event)],
    })
    const { removeRelationsToEntry } = await import('@/collections/hooks/removeRelationsToEntry')
    const { config: time } = tools.payload.collections.time
    const { createLocalReq } = await import('payload')

    // As if a time with the id of the event was deleted.
    await removeRelationsToEntry({
      collection: time,
      context: {},
      id: event.id,
      req: await createLocalReq({}, tools.payload),
    })

    expect(await tools.targetsOf(person)).toEqual([`after event:${event.id}`])
  })
})
