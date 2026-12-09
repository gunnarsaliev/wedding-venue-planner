import { describe, expect, it } from 'vitest'

import { slugify } from '@/lib/slugify'

describe('slugify', () => {
  it.each([
    ['Сватба в София', 'svatba-v-sofia'],
    ['Мария & Иван', 'maria-and-ivan'],
    ['Щастие и любов', 'shtastie-i-lyubov'],
    ['Юлия Ценова', 'yulia-tsenova'],
    ['Жълт цвят', 'zhalt-tsvyat'],
    ['Историята на България', 'istoriyata-na-bulgaria'],
    ['Български рози', 'bulgarski-rozi'],
    ['Ресторант "Хоризонт"', 'restorant-horizont'],
    ['Café Crème', 'cafe-creme'],
    ["Elena & Stefan's Wedding", 'elena-and-stefans-wedding'],
    ['', ''],
  ])('%s → %s', (input, expected) => {
    expect(slugify(input)).toBe(expected)
  })
})
