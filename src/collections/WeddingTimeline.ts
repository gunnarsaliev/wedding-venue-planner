import type { CollectionConfig } from 'payload'

import { assignDefaultWedding, workspaceCollectionAccess } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { revalidateTimelineAfterChange, revalidateTimelineAfterDelete } from '../lib/cache/hooks'
import { TIMELINE_AUDIENCES } from '../lib/constants'

export const WeddingTimeline: CollectionConfig = {
  slug: 'wedding-timeline',
  labels: { singular: 'Timeline Item', plural: 'Wedding Timeline' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['timeSlot', 'title', 'locationArea', 'audience', 'wedding'],
    group: 'Guests & Day-Of',
  },
  defaultSort: 'timeSlot',
  access: workspaceCollectionAccess(),
  hooks: {
    beforeValidate: [assignDefaultWedding],
    afterChange: [revalidateTimelineAfterChange],
    afterDelete: [revalidateTimelineAfterDelete],
  },
  fields: [
    weddingField(),
    {
      type: 'row',
      fields: [
        {
          name: 'timeSlot',
          type: 'text',
          required: true,
          admin: { width: '25%', placeholder: '16:30', description: '24h, e.g. 16:30' },
        },
        { name: 'title', type: 'text', required: true, admin: { width: '75%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'locationArea', type: 'text', admin: { width: '50%' } },
        {
          name: 'audience',
          type: 'select',
          options: [...TIMELINE_AUDIENCES],
          defaultValue: 'Public Guest Program',
          admin: { width: '50%' },
        },
      ],
    },
    { name: 'responsibleUser', type: 'relationship', relationTo: 'users' },
    { name: 'notes', type: 'textarea' },
  ],
}
