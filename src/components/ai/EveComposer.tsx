'use client'

import { useTranslations } from 'next-intl'
import type { RefObject } from 'react'

import { Icon } from '@/components/ui/Icon'

import type { EveChatState } from './useEveChat'

/** Message box with Send / Stop, shared by the side panel and the chat page. */
export function EveComposer({
  chat,
  inputRef,
  disabled,
  onSend,
  large = false,
}: {
  chat: EveChatState
  inputRef: RefObject<HTMLTextAreaElement | null>
  disabled: boolean
  onSend: (text: string) => void
  large?: boolean
}) {
  const t = useTranslations('Eve')
  const { input, setInput, busy, stop, navigateHistory } = chat
  const roundBtn = 'flex size-10 shrink-0 items-center justify-center rounded-full text-ivory transition active:scale-95 disabled:opacity-35'
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSend(input)
      }}
    >
      <div
        className={`flex items-end gap-2 border border-linen bg-white p-2 transition-shadow focus-within:border-sage/60 ${
          large ? 'rounded-[1.75rem] pl-4 shadow-[0_10px_40px_-18px_rgb(35_33_32/0.35)]' : 'rounded-2xl'
        }`}
      >
        <label htmlFor="eve-input" className="sr-only">
          {t('messageLabel')}
        </label>
        <textarea
          id="eve-input"
          ref={inputRef}
          rows={1}
          value={input}
          disabled={disabled}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              onSend(input)
            } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey) {
              if (navigateHistory(e.key === 'ArrowUp' ? 'up' : 'down', e.currentTarget)) e.preventDefault()
            }
          }}
          placeholder={disabled ? t('noWeddingSelected') : t('placeholder')}
          className={`field-sizing-content min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base focus:outline-none ${large ? 'max-h-52' : 'max-h-32 sm:text-sm'}`}
        />
        {busy ? (
          <button type="button" onClick={stop} aria-label={t('stop')} title={t('stop')} className={`${roundBtn} bg-charcoal`}>
            <Icon name="stopFill" />
          </button>
        ) : (
          <button type="submit" disabled={!input.trim() || disabled} aria-label={t('send')} title={t('send')} className={`${roundBtn} bg-sage hover:bg-sage-dark`}>
            <Icon name="arrowUp" className="text-lg" />
          </button>
        )}
      </div>
    </form>
  )
}
