import type { CollectionConfig } from 'payload'

import { revalidateAfterChange, revalidateAfterDelete } from '@/collections/hooks/revalidateContent'
import { revalidateSidebarAfterChange } from '@/collections/hooks/revalidateSidebar'

import { ongoingField } from './fields/ongoing'
import { temporalRelationsField } from './fields/temporalRelations'
import { validateEndYear, validateStartYear } from './fields/years'
import { algoliaAfterChange, algoliaAfterDelete } from './hooks/algolia'
import { removeRelationsToEntry } from './hooks/removeRelationsToEntry'
import { validateTemporalOrder } from './hooks/validateTemporalOrder'

export const configTime: CollectionConfig<'time'> = {
  slug: 'time',
  labels: {
    singular: 'Time Period',
    plural: 'Time Periods',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'startYear', 'endYear'],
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
        description: 'Name of the time period',
      },
    },
    {
      name: 'startYear',
      type: 'number',
      admin: {
        description: 'Start year of the time period (negative for BCE). Leave empty if unknown.',
      },
      validate: validateStartYear,
    },
    {
      name: 'endYear',
      type: 'number',
      admin: {
        description: 'End year of the time period (negative for BCE). Leave empty if unknown.',
      },
      validate: validateEndYear,
    },
    ongoingField,
    temporalRelationsField('time'),
    {
      name: 'image',
      type: 'relationship',
      relationTo: 'media',
      hasMany: false,
      admin: {
        description: 'Associated image for the time period',
      },
    },
    {
      name: 'content',
      type: 'richText',
      localized: true,
      admin: {
        description: 'Rich text content about the time period',
      },
    },
    {
      name: 'wolLink',
      type: 'text',
      admin: {
        description: 'External reference link (e.g., to Watchtower Online Library)',
      },
    },
  ],
}
