import type { CollectionConfig } from 'payload'

import { revalidateAfterChange, revalidateAfterDelete } from '@/collections/hooks/revalidateContent'
import { revalidateSidebarAfterChange } from '@/collections/hooks/revalidateSidebar'

import { temporalRelationsField } from './fields/temporalRelations'
import { algoliaAfterChange, algoliaAfterDelete } from './hooks/algolia'
import { removeRelationsToEntry } from './hooks/removeRelationsToEntry'
import { validateTemporalOrder } from './hooks/validateTemporalOrder'

export const configEvent: CollectionConfig<'event'> = {
  slug: 'event',
  labels: {
    singular: 'Event',
    plural: 'Events',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'year'],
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
        description: 'Name of the event',
      },
    },
    {
      name: 'year',
      type: 'number',
      admin: {
        description: 'Year when the event occurred (negative for BCE). Leave empty if unknown.',
      },
    },
    temporalRelationsField('event'),
    {
      name: 'image',
      type: 'relationship',
      relationTo: 'media',
      hasMany: false,
      admin: {
        description: 'Associated image for the event',
      },
    },
    {
      name: 'content',
      type: 'richText',
      localized: true,
      admin: {
        description: 'Rich text content about the event',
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
