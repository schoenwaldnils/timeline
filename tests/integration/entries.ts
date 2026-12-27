import { randomUUID } from 'node:crypto'

import config from '@payload-config'
import { getPayload, type Payload, ValidationError } from 'payload'
import { expect } from 'vitest'

import type { Event, Person, Time } from '@/payload-types'
import type { EntryType, TemporalRelationKind } from '@/utils/sequence'

type EntryData = Partial<Omit<Person & Pick<Event, 'year'>, 'id' | 'createdAt' | 'updatedAt'>>
type Relations = NonNullable<Event['temporalRelations']>

/** Refers to an entry in any collection. */
export type EntryRef = { type: EntryType; id: number; name: string }

/** Marks all records of this run, so they can be told apart from existing data. */
const PREFIX = `TEMP-TEST ${randomUUID().slice(0, 8)}`

export const relation = (
  kind: TemporalRelationKind,
  { type, id }: EntryRef,
): Relations[number] => ({
  relation: kind,
  target: { relationTo: type, value: id },
})

export const createEntryTools = async () => {
  const payload: Payload = await getPayload({ config })

  // The setup file checked the url. This checks where the connection really ended up.
  const { rows } = await payload.db.pool.query<{ name: string }>(
    'SELECT current_database() AS name',
  )
  if (rows[0].name === 'timeline') throw new Error('Refusing to write to the everyday database.')

  const created: EntryRef[] = []

  const create = async (
    type: EntryType,
    label: string,
    data: EntryData = {},
  ): Promise<EntryRef> => {
    const name = `${PREFIX} ${label}`
    const { id } = await payload.create({
      collection: type,
      data: { ...(type === 'person' && { gender: 'male' }), ...data, name } as Person,
      locale: 'de',
    })
    const ref = { type, id, name }
    created.push(ref)
    return ref
  }

  const update = (ref: EntryRef, data: EntryData) =>
    payload.update({
      collection: ref.type,
      id: ref.id,
      data: data,
      locale: 'de',
    })

  const read = (ref: EntryRef): Promise<Person | Time | Event> =>
    payload.findByID({ collection: ref.type, id: ref.id, depth: 0, locale: 'de' })

  /** Writes past all hooks and checks, as an import or a manual query would. */
  const forceRelations = async (ref: EntryRef, relations: Relations) => {
    await payload.db.updateOne({
      collection: ref.type,
      id: ref.id,
      data: { temporalRelations: relations.map((row) => ({ ...row, id: randomUUID() })) },
      returning: false,
    })
  }

  const targetsOf = async (ref: EntryRef) =>
    ((await read(ref)).temporalRelations ?? []).map(
      ({ relation: kind, target }) =>
        `${kind} ${target?.relationTo}:${String(target?.value as number | undefined)}`,
    )

  const forget = (ref: EntryRef) => {
    created.splice(created.indexOf(ref), 1)
  }

  const remove = async (ref: EntryRef) => {
    await payload.delete({ collection: ref.type, id: ref.id })
    forget(ref)
  }

  /** Deletes the row only, so that relations to it lose their target. */
  const forceRemove = async (ref: EntryRef) => {
    await payload.db.deleteOne({
      collection: ref.type,
      returning: false,
      where: { id: { equals: ref.id } },
    })
    forget(ref)
  }

  const cleanUp = async () => {
    for (const ref of [...created]) await remove(ref)
  }

  return {
    payload,
    create,
    update,
    read,
    forceRelations,
    targetsOf,
    remove,
    forceRemove,
    cleanUp,
  }
}

export type EntryTools = Awaited<ReturnType<typeof createEntryTools>>

/** Expects the save to be rejected by validation and returns the errors shown at the fields. */
export const validationErrorsOf = async (save: Promise<unknown>) => {
  const error: unknown = await save.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ValidationError)
  return (error as ValidationError).data.errors.map(({ message, path }) => ({ message, path }))
}
