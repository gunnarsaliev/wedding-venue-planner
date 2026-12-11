/** Cookie remembering whether Eve's desktop panel is docked open ('1'); closed unless opened. */
export const EVE_OPEN_COOKIE = 'eve-panel'
export const EVE_WIDTH_OPEN = '380px'
export const EVE_WIDTH_CLOSED = '44px'

/** MCP tools that change data; Eve's UI refreshes the page after one of these runs. */
export const EVE_MUTATING_TOOLS = ['addGuests', 'updateGuest', 'addTask', 'updateTask', 'logFunding', 'logExpense', 'addTimelineItem']

/** Dispatch `new Event(EVE_OPEN_EVENT)` on window to open Eve from anywhere. */
export const EVE_OPEN_EVENT = 'eve:open'
/** Sent when a conversation starts, gets a new message or is deleted: the sidebar reloads Recents. */
export const EVE_CHATS_EVENT = 'eve:chats'
/** Sent by "New chat": an open chat page starts over even though its route doesn't change. */
export const EVE_NEW_CHAT_EVENT = 'eve:new-chat'

/** Full-page chat; saved conversations live at `${CHAT_PATH}/<id>`. */
export const CHAT_PATH = '/dashboard/chat'
export const isChatPath = (pathname: string) => pathname === CHAT_PATH || pathname.startsWith(`${CHAT_PATH}/`)

/** Random chat id (UUID v4). `crypto.randomUUID` is missing on plain-http addresses such as a phone testing over Wi-Fi. */
export function newChatId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
