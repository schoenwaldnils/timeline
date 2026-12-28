import type { CollectionConfig, RelationshipFieldManyValidation } from 'payload'

import { revalidateAfterChange, revalidateAfterDelete } from '@/collections/hooks/revalidateContent'
import { revalidateSidebarAfterChange } from '@/collections/hooks/revalidateSidebar'

import { ongoingField } from './fields/ongoing'
import { temporalRelationsField } from './fields/temporalRelations'
import { validateEndYear, validateStartYear } from './fields/years'
import { algoliaAfterChange, algoliaAfterDelete } from './hooks/algolia'
import { removeRelationsToEntry } from './hooks/removeRelationsToEntry'
import { validateTemporalOrder } from './hooks/validateTemporalOrder'

// Relationship values come back as a bare id for single-collection relations,
// or as a { relationTo, value } object for polymorphic ones. Normalize to the id.
const toRelationId = (relation: unknown): number | string | null => {
  if (relation == null) return null
  if (typeof relation === 'object') {
    const value = (relation as { value?: unknown }).value
    return typeof value === 'number' || typeof value === 'string' ? value : null
  }
  return typeof relation === 'number' || typeof relation === 'string' ? relation : null
}

const validateSpouse: RelationshipFieldManyValidation = (value, { data }) => {
  const id = (data as { id?: number | string })?.id
  if (Array.isArray(value) && id != null && value.some((spouse) => toRelationId(spouse) === id)) {
    return 'A person cannot be their own spouse'
  }
  return true
}

const validateChildren: RelationshipFieldManyValidation = (value, { data }) => {
  const id = (data as { id?: number | string })?.id
  if (Array.isArray(value) && id != null && value.some((child) => toRelationId(child) === id)) {
    return 'A person cannot be their own child'
  }
  return true
}

export const configPerson: CollectionConfig<'person'> = {
  slug: 'person',
  labels: {
    singular: 'Person',
    plural: 'Persons',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'gender', 'startYear', 'endYear'],
    group: 'Content',
  },
  access: {
    read: () => true,
  },
  // Several entries at once could contradict each other in ways a single check cannot see.
  disableBulkEdit: true,
  disableBulkDelete: true,
  hooks: {
    beforeChange: [validateTemporalOrder],
    afterChange: [algoliaAfterChange, revalidateSidebarAfterChange, revalidateAfterChange],
    beforeDelete: [removeRelationsToEntry],
    afterDelete: [algoliaAfterDelete, revalidateAfterDelete],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      localized: true,
      admin: {
        description: 'The name of the person',
      },
    },
    {
      name: 'gender',
      type: 'select',
      required: true,
      options: [
        {
          label: 'Male',
          value: 'male',
        },
        {
          label: 'Female',
          value: 'female',
        },
      ],
      admin: {
        description: 'Gender of the person',
      },
    },
    ongoingField,
    {
      name: 'startYear',
      type: 'number',
      admin: {
        description: 'Year the person was born (negative for BCE)',
      },
      validate: validateStartYear,
    },
    {
      name: 'endYear',
      type: 'number',
      admin: {
        description: 'Year the person died (negative for BCE). Leave empty if unknown.',
      },
      validate: validateEndYear,
    },
    {
      name: 'startBlurriness',
      type: 'number',
      min: 0,
      defaultValue: 0,
      admin: {
        description: 'Uncertainty for the birth date, in years (gradient blur width)',
      },
    },
    {
      name: 'endBlurriness',
      type: 'number',
      min: 0,
      defaultValue: 0,
      admin: {
        description: 'Uncertainty for the death date, in years (gradient blur width)',
      },
    },
    {
      name: 'spouse',
      type: 'relationship',
      relationTo: 'person',
      hasMany: true,
      admin: {
        description: 'Spouse relationship(s)',
      },
      validate: validateSpouse,
    },
    {
      name: 'children',
      type: 'relationship',
      relationTo: 'person',
      hasMany: true,
      admin: {
        description: 'Children relationships',
      },
      validate: validateChildren,
    },
    temporalRelationsField('person'),
    {
      name: 'image',
      type: 'relationship',
      relationTo: 'media',
      hasMany: false,
      admin: {
        description: 'Associated image',
      },
    },
    {
      name: 'content',
      type: 'richText',
      localized: true,
      admin: {
        description: 'Rich text content about the person',
      },
    },
    {
      name: 'wolLink',
      type: 'text',
      admin: {
        description: 'External reference link (Watchtower Online Library)',
      },
    },
  ],
}
