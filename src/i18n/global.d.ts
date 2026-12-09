import type messages from '../../messages/en.json'
import type { routing } from './routing'

// Typed translation keys and locales: a missing English message is a type error
declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number]
    Messages: typeof messages
  }
}
