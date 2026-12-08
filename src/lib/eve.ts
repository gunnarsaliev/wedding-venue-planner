/** Cookie remembering whether Eve's desktop panel is docked open ('1') or collapsed ('0'). */
export const EVE_OPEN_COOKIE = 'eve-open'
export const EVE_WIDTH_OPEN = '380px'
export const EVE_WIDTH_CLOSED = '44px'

/** MCP tools that change data; Eve's UI refreshes the page after one of these runs. */
export const EVE_MUTATING_TOOLS = ['addGuests', 'updateGuest', 'addTask', 'updateTask', 'logFunding', 'logExpense', 'addTimelineItem']

/** Dispatch `new Event(EVE_OPEN_EVENT)` on window to open Eve from anywhere. */
export const EVE_OPEN_EVENT = 'eve:open'
