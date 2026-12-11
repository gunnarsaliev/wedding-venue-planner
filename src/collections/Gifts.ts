import type { CollectionConfig } from 'payload'

import { assignDefaultWedding, workspaceCollectionAccess } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { GIFT_KINDS, GIFT_PRIORITIES, MAX_GIFT_QUANTITY } from '../lib/gifts/logic'

const httpUrl = (value: unknown) => !value || /^https?:\/\/\S+$/i.test(String(value)) || 'Use a full link starting with https://'

/** The couple's wish list: physical gifts and money funds (honeymoon, new home…). */
export const Gifts: CollectionConfig = {
  slug: 'gifts',
  labels: { singular: { en: 'Gift', bg: 'Подарък' }, plural: { en: 'Gift list', bg: 'Списък с подаръци' } },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'kind', 'price', 'quantity', 'goal', 'wedding'], group: 'Guests & Day-Of' },
  access: workspaceCollectionAccess({ denyVendors: true }),
  hooks: {
    beforeValidate: [assignDefaultWedding],
    // Reservations require their gift: remove them first
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: 'gift-reservations', where: { gift: { equals: id } }, overrideAccess: true, req })
      },
    ],
  },
  defaultSort: 'order',
  fields: [
    weddingField(),
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          label: { en: 'Type', bg: 'Вид' },
          type: 'select',
          required: true,
          defaultValue: 'item',
          options: GIFT_KINDS.map((value) => ({ value, label: { item: { en: 'Gift', bg: 'Подарък' }, fund: { en: 'Money fund', bg: 'Паричен фонд' } }[value] })),
          admin: { width: '30%' },
        },
        { name: 'title', label: { en: 'Title', bg: 'Заглавие' }, type: 'text', required: true, maxLength: 140, admin: { width: '70%' } },
      ],
    },
    { name: 'description', label: { en: 'Description', bg: 'Описание' }, type: 'textarea', maxLength: 600 },
    {
      type: 'row',
      fields: [
        { name: 'url', label: { en: 'Shop link', bg: 'Линк към магазин' }, type: 'text', maxLength: 1000, validate: httpUrl, admin: { width: '50%' } },
        { name: 'imageUrl', label: { en: 'Image link', bg: 'Линк към снимка' }, type: 'text', maxLength: 1000, validate: httpUrl, admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'price', label: { en: 'Price (each)', bg: 'Цена (бр.)' }, type: 'number', min: 0, admin: { width: '25%', condition: (d) => d?.kind !== 'fund' } },
        {
          name: 'quantity',
          label: { en: 'Quantity wanted', bg: 'Желано количество' },
          type: 'number',
          min: 1,
          max: MAX_GIFT_QUANTITY,
          defaultValue: 1,
          admin: { width: '25%', condition: (d) => d?.kind !== 'fund' },
        },
        {
          name: 'goal',
          label: { en: 'Fund goal', bg: 'Цел на фонда' },
          type: 'number',
          min: 0,
          admin: { width: '25%', condition: (d) => d?.kind === 'fund', description: { en: '0 = no target', bg: '0 = без цел' } },
        },
        {
          name: 'priority',
          label: { en: 'Priority', bg: 'Приоритет' },
          type: 'select',
          defaultValue: 'niceToHave',
          options: GIFT_PRIORITIES.map((value) => ({
            value,
            label: { mustHave: { en: 'Most wanted', bg: 'Най-желано' }, niceToHave: { en: 'Nice to have', bg: 'Би било чудесно' } }[value],
          })),
          admin: { width: '25%' },
        },
      ],
    },
    { name: 'order', type: 'number', defaultValue: 0, index: true, admin: { position: 'sidebar' } },
    {
      name: 'hidden',
      label: { en: 'Hide from guests', bg: 'Скрий от гостите' },
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'received',
      label: { en: 'Received', bg: 'Получен' },
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: { en: 'For your own tracking and thank-you notes.', bg: 'За ваша справка и благодарствени картички.' } },
    },
  ],
}
