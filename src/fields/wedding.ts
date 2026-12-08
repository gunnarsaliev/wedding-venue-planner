import type { RelationshipField } from 'payload'

/** Required, indexed link to the owning wedding workspace. */
export const weddingField = (): RelationshipField => ({
  name: 'wedding',
  type: 'relationship',
  relationTo: 'weddings',
  required: true,
  index: true,
  admin: {
    position: 'sidebar',
    description: 'Filled in automatically when you belong to a single wedding.',
  },
})
