import createMiddleware from 'next-intl/middleware'

import { routing } from './i18n/routing'

/** Adds/strips the /bg prefix and remembers the visitor's language (NEXT_LOCALE cookie). */
export default createMiddleware(routing)

export const config = {
  // Everything except Payload (admin, REST/GraphQL API), Next internals and files
  matcher: ['/((?!api|admin|my-route|og|_next|_vercel|.*\\..*).*)'],
}
