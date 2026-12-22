/**
 * Iconify icons (Phosphor set) rendered as CSS masks by `@iconify/tailwind4`.
 * Tailwind only generates icons whose full class appears in source, so every
 * icon used in the app is listed here as a literal. They inherit text colour
 * and scale with font-size (1em by default).
 */
export const ICONS = {
  sparkle: 'icon-[ph--sparkle-fill]',
  heart: 'icon-[ph--heart-fill]',
  listChecks: 'icon-[ph--list-checks]',
  listBullets: 'icon-[ph--list-bullets]',
  arrowsOut: 'icon-[ph--arrows-out-simple]',
  arrowsIn: 'icon-[ph--arrows-in-simple]',
  calendarHeart: 'icon-[ph--calendar-heart]',
  calendarX: 'icon-[ph--calendar-x]',
  usersThree: 'icon-[ph--users-three]',
  coins: 'icon-[ph--coins]',
  userPlus: 'icon-[ph--user-plus]',
  user: 'icon-[ph--user]',
  users: 'icon-[ph--users]',
  envelope: 'icon-[ph--envelope-simple]',
  clipboard: 'icon-[ph--clipboard-text]',
  check: 'icon-[ph--check]',
  checkCircle: 'icon-[ph--check-circle-fill]',
  x: 'icon-[ph--x]',
  warning: 'icon-[ph--warning]',
  arrowRight: 'icon-[ph--arrow-right]',
  send: 'icon-[ph--paper-plane-tilt]',
  stop: 'icon-[ph--stop]',
  minus: 'icon-[ph--minus]',
  plus: 'icon-[ph--plus]',
  skip: 'icon-[ph--skip-forward]',
  pencil: 'icon-[ph--pencil-simple]',
  retry: 'icon-[ph--arrow-counter-clockwise]',
  // Seating planner
  tableRound: 'icon-[ph--circle]',
  tableLong: 'icon-[ph--rectangle]',
  tableSquare: 'icon-[ph--square]',
  printer: 'icon-[ph--printer]',
  magicWand: 'icon-[ph--magic-wand]',
  rotateRight: 'icon-[ph--arrow-clockwise]',
  rotateLeft: 'icon-[ph--arrow-counter-clockwise]',
  trash: 'icon-[ph--trash]',
  link: 'icon-[ph--link]',
  linkBreak: 'icon-[ph--link-break]',
  search: 'icon-[ph--magnifying-glass]',
  chair: 'icon-[ph--chair]',
  handTap: 'icon-[ph--hand-tap]',
  dragHandle: 'icon-[ph--dots-six-vertical]',
  // Site navigation
  arrowUp: 'icon-[ph--arrow-up]',
  info: 'icon-[ph--info]',
  newspaper: 'icon-[ph--newspaper]',
  question: 'icon-[ph--question]',
  fileText: 'icon-[ph--file-text]',
  shieldCheck: 'icon-[ph--shield-check]',
  chat: 'icon-[ph--chat-circle-text]',
  house: 'icon-[ph--house]',
  signIn: 'icon-[ph--sign-in]',
  rocket: 'icon-[ph--rocket-launch]',
  squaresFour: 'icon-[ph--squares-four]',
  globe: 'icon-[ph--globe-simple]',
  // App sidebar
  sidebar: 'icon-[ph--sidebar-simple]',
  menu: 'icon-[ph--list]',
  notePencil: 'icon-[ph--note-pencil]',
  dots: 'icon-[ph--dots-three-circle]',
  caretDown: 'icon-[ph--caret-down]',
  gift: 'icon-[ph--gift]',
  gear: 'icon-[ph--gear-six]',
  signOut: 'icon-[ph--sign-out]',
  expand: 'icon-[ph--arrows-out-simple]',
  stopFill: 'icon-[ph--stop-fill]',
  // Priorities
  tree: 'icon-[ph--tree]',
  stamp: 'icon-[ph--stamp]',
  church: 'icon-[ph--church]',
  wine: 'icon-[ph--wine]',
  bed: 'icon-[ph--bed]',
  airplane: 'icon-[ph--airplane-tilt]',
  confetti: 'icon-[ph--confetti]',
  flowerLotus: 'icon-[ph--flower-lotus]',
  // Money
  eur: 'icon-[ph--currency-eur]',
  usd: 'icon-[ph--currency-dollar]',
  gbp: 'icon-[ph--currency-gbp]',
  piggyBank: 'icon-[ph--piggy-bank]',
  handHeart: 'icon-[ph--hand-heart]',
  // Expense categories
  buildings: 'icon-[ph--buildings]',
  camera: 'icon-[ph--camera]',
  dress: 'icon-[ph--dress]',
  cake: 'icon-[ph--cake]',
  flower: 'icon-[ph--flower]',
  car: 'icon-[ph--car]',
  music: 'icon-[ph--music-notes]',
  scales: 'icon-[ph--scales]',
  champagne: 'icon-[ph--champagne]',
  // Task manager
  flag: 'icon-[ph--flag-fill]',
  calendar: 'icon-[ph--calendar-blank]',
  funnel: 'icon-[ph--funnel-simple]',
  sort: 'icon-[ph--arrows-down-up]',
  smiley: 'icon-[ph--smiley]',
  dotsThree: 'icon-[ph--dots-three]',
  copy: 'icon-[ph--copy]',
  chatDots: 'icon-[ph--chat-circle-dots]',
  hourglass: 'icon-[ph--hourglass-medium]',
  circleDashed: 'icon-[ph--circle-dashed]',
} as const

export type IconName = keyof typeof ICONS

export function Icon({ name, className = '', label }: { name: IconName; className?: string; label?: string }) {
  return (
    <span
      className={`inline-block shrink-0 align-[-0.125em] ${ICONS[name]} ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  )
}

/** Icon for a known option value (priorities, currencies, yes/no, contributors, expense categories). */
export const OPTION_ICONS: Record<string, IconName> = {
  outdoor_ceremony: 'tree',
  civil_ceremony: 'stamp',
  church_ceremony: 'church',
  outside_alcohol: 'wine',
  accommodation_block: 'bed',
  honeymoon: 'airplane',
  wedding_games: 'confetti',
  pro_decorations: 'flowerLotus',
  EUR: 'eur',
  USD: 'usd',
  GBP: 'gbp',
  BGN: 'coins',
  yes: 'check',
  true: 'check',
  no: 'x',
  false: 'x',
  groom: 'user',
  bride: 'user',
  groomsParents: 'users',
  bridesParents: 'users',
  joint: 'piggyBank',
  'Venue, Catering & Rooms': 'buildings',
  'Photo, Video & DJ': 'camera',
  'Attire, Rings & Beauty': 'dress',
  Honeymoon: 'airplane',
  'Drinks & Wedding Cake': 'cake',
  'Flowers, Decor & Stationery': 'flower',
  'Ceremonies & Transport': 'car',
  'Entertainment, Games & Favors': 'music',
  'Legal, Fees & Contingencies': 'scales',
  'Pre-Wedding & Thank-You Events': 'champagne',
}

export const optionIcon = (value: string): IconName | null => OPTION_ICONS[value] ?? OPTION_ICONS[value.toLowerCase()] ?? null
