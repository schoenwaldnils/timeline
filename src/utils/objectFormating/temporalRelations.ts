import type { AlgoliaIndex } from '@/@types/algolia.d'
import type { TemporalRelation } from '@/@types/TemporalRelation.d'
import type { Event, Person, Time } from '@/payload-types'

type RelationRows = Person['temporalRelations'] | Time['temporalRelations']

/** An entry of any collection, as far as its temporal relations are concerned. */
export type RelationSource = Pick<Event, 'id' | 'name' | 'temporalRelations'>

const reversed: Record<TemporalRelation['relation'], TemporalRelation['relation']> = {
  before: 'after',
  while: 'while',
  after: 'before',
}

/** The relations stored on the entry itself. Targets must be populated (depth >= 1). */
export const toOwnRelations = (rows: RelationRows): TemporalRelation[] =>
  (rows ?? []).flatMap(({ relation, target }) => {
    // A deleted target is not populated, so there is nothing to show.
    if (!target || !target.value || typeof target.value !== 'object') return []

    return [
      { relation, type: target.relationTo, id: String(target.value.id), name: target.value.name },
    ]
  })

/** The relations other entries store about this one, read from this entry's side. */
export const toInverseRelations = (
  sources: Record<AlgoliaIndex, RelationSource[]>,
  targetType: AlgoliaIndex,
  targetId: number,
): TemporalRelation[] =>
  (['person', 'time', 'event'] as const).flatMap((type) =>
    sources[type].flatMap(({ id, name, temporalRelations }) =>
      (temporalRelations ?? []).flatMap(({ relation, target }) => {
        if (!target || target.relationTo !== targetType) return []
        const value = typeof target.value === 'object' ? target.value?.id : target.value
        if (value !== targetId) return []

        return [{ relation: reversed[relation], type, id: String(id), name }]
      }),
    ),
  )
