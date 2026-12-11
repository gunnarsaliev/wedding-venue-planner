'use client'

import { motion } from 'motion/react'
import { useId, useState } from 'react'

import { Icon } from '@/components/ui/Icon'

export type FaqItem = { id: number; question: string; answer: React.ReactNode }

/** One-open-at-a-time accordion; answers are server-rendered, always present in the HTML. */
export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const base = useId()
  return (
    <ul className="divide-y divide-linen border-y border-linen">
      {items.map((item) => {
        const isOpen = open === item.id
        const panelId = `${base}-${item.id}`
        return (
          <li key={item.id}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : item.id)}
                className="group flex w-full items-center justify-between gap-4 py-5 text-left font-serif text-lg leading-snug transition-colors hover:text-sage sm:text-xl"
              >
                {item.question}
                <motion.span
                  animate={{ rotate: isOpen ? 45 : 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 26 }}
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors ${isOpen ? 'border-gold/60 bg-gold/10 text-gold' : 'border-linen text-charcoal/60 group-hover:border-gold/60'}`}
                >
                  <Icon name="plus" />
                </motion.span>
              </button>
            </h3>
            {/* Always in the HTML so search and AI crawlers can read every answer; collapsed visually and to keyboard/AT when closed */}
            <motion.div
              id={panelId}
              role="region"
              aria-label={item.question}
              inert={!isOpen}
              initial={false}
              animate={{ height: isOpen ? 'auto' : 0, opacity: isOpen ? 1 : 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pr-12 pb-6">{item.answer}</div>
            </motion.div>
          </li>
        )
      })}
    </ul>
  )
}
