import type { ServerProps } from 'payload'
import React from 'react'

const COPY = {
  en: {
    emblem: 'Two interlocking rings framed by olive sprigs',
    eyebrow: 'Wedding Planning Portal',
    welcome: 'Welcome back. Couples planning their day and wedding planning agencies managing many celebrations can sign in here.',
  },
  bg: {
    emblem: 'Две преплетени халки, обрамчени от маслинови клонки',
    eyebrow: 'Портал за планиране на сватби',
    welcome: 'Добре дошли отново. Тук влизат двойките, които планират своя ден, и агенциите, които организират много сватби.',
  },
}

/** Payload passes server props (including the admin `i18n`) to `beforeLogin` components. */
export const WeddingLoginHeader: React.FC<Partial<ServerProps>> = ({ i18n }) => {
  const copy = i18n?.language === 'bg' ? COPY.bg : COPY.en
  return (
    <div className="wedding-login-header">
      <svg
        className="wedding-login-header__emblem"
        viewBox="0 0 120 80"
        width="120"
        height="80"
        role="img"
        aria-label={copy.emblem}
      >
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Left sprig */}
          <path d="M30 62 C22 52 18 40 20 26" stroke="#6B7A68" strokeWidth="1.4" />
          <path d="M24 50 c-6 -1 -9 -5 -9 -9 c5 0 8 3 9 9z" fill="#6B7A68" fillOpacity="0.25" stroke="#6B7A68" strokeWidth="1" />
          <path d="M21 39 c-6 -2 -8 -6 -7 -10 c5 1 7 4 7 10z" fill="#6B7A68" fillOpacity="0.25" stroke="#6B7A68" strokeWidth="1" />
          <path d="M26 56 c5 -3 9 -2 11 1 c-4 3 -8 2 -11 -1z" fill="#6B7A68" fillOpacity="0.25" stroke="#6B7A68" strokeWidth="1" />
          {/* Right sprig */}
          <path d="M90 62 C98 52 102 40 100 26" stroke="#6B7A68" strokeWidth="1.4" />
          <path d="M96 50 c6 -1 9 -5 9 -9 c-5 0 -8 3 -9 9z" fill="#6B7A68" fillOpacity="0.25" stroke="#6B7A68" strokeWidth="1" />
          <path d="M99 39 c6 -2 8 -6 7 -10 c-5 1 -7 4 -7 10z" fill="#6B7A68" fillOpacity="0.25" stroke="#6B7A68" strokeWidth="1" />
          <path d="M94 56 c-5 -3 -9 -2 -11 1 c4 3 8 2 11 -1z" fill="#6B7A68" fillOpacity="0.25" stroke="#6B7A68" strokeWidth="1" />
          {/* Rings */}
          <circle cx="51" cy="44" r="15" stroke="#B59A6B" strokeWidth="2.2" />
          <circle cx="69" cy="44" r="15" stroke="#B59A6B" strokeWidth="2.2" />
          {/* Diamond */}
          <path d="M66 25 l3 -4 l3 4 l-3 3z" fill="#B59A6B" fillOpacity="0.35" stroke="#B59A6B" strokeWidth="1" />
        </g>
      </svg>
      <p className="wedding-login-header__eyebrow">{copy.eyebrow}</p>
      <h1 className="wedding-login-header__title">Vows &amp; Venues</h1>
      <div className="wedding-login-header__rule" aria-hidden="true" />
      <p className="wedding-login-header__subtitle">{copy.welcome}</p>
    </div>
  )
}

export default WeddingLoginHeader
