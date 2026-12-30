import { getTranslations } from 'next-intl/server'

import { Icon } from '@/components/ui/Icon'
import { Link } from '@/i18n/navigation'

/** Switch between the checklist and its progress log. */
export async function TasksNav({ current }: { current: 'checklist' | 'progress' }) {
  const t = await getTranslations('Progress')
  const items = [
    { key: 'checklist', href: '/dashboard/tasks', icon: 'listChecks', label: t('nav.checklist') },
    { key: 'progress', href: '/dashboard/tasks/progress', icon: 'calendar', label: t('nav.progress') },
  ] as const
  return (
    <nav aria-label={t('nav.label')} className="flex gap-1 rounded-full bg-mist p-1">
      {items.map((item) => {
        const on = item.key === current
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={on ? 'page' : undefined}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm transition focus-visible:outline-2 focus-visible:outline-gold ${
              on ? 'bg-charcoal text-ivory' : 'text-charcoal/75 hover:bg-white hover:text-charcoal'
            }`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
