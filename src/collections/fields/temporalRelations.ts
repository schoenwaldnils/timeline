import type { ArrayField, CollectionSlug, FilterOptions } from 'payload'

type EntrySlug = Extract<CollectionSlug, 'person' | 'time' | 'event'>

/** An entry cannot relate to itself, so it is left out of its own target options. */
const excludeSelf =
  (ownSlug: EntrySlug): FilterOptions =>
  ({ id, relationTo }) =>
    relationTo === ownSlug && id != null ? { id: { not_equals: id } } : true

/**
 * Places an entry in time relative to other entries. Each row reads from the entry
 * being edited: "this entry is after that entry". Only this side is stored.
 */
export const temporalRelationsField = (ownSlug: EntrySlug): ArrayField => ({
  name: 'temporalRelations',
  type: 'array',
  labels: {
    singular: 'Temporal relation',
    plural: 'Temporal relations',
  },
  admin: {
    description:
      'Places this entry before, while or after another one. Useful when years are unknown.',
    components: {
      RowLabel: '@/app/(payload)/components/TemporalRelationRowLabel',
    },
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'relation',
          type: 'select',
          required: true,
          options: [
            { label: 'before', value: 'before' },
            { label: 'while', value: 'while' },
            { label: 'after', value: 'after' },
          ],
          admin: {
            width: '25%',
            description: 'This entry is …',
          },
        },
        {
          name: 'target',
          type: 'relationship',
          relationTo: ['person', 'time', 'event'],
          required: true,
          filterOptions: excludeSelf(ownSlug),
          admin: {
            width: '75%',
            description: '… this other entry',
          },
        },
      ],
    },
  ],
})
