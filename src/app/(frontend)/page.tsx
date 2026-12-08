import Link from 'next/link'

import { AmbientGlow, Float, Reveal, Stagger, StaggerItem } from '@/components/motion'
import { Rings } from '@/components/ui/Rings'
import { btnPrimary, btnSecondary, cardCls, eyebrowCls } from '@/components/ui/styles'
import { getCurrentUser } from '@/lib/session'

const FEATURES = [
  {
    title: 'Venue Policy Comparison',
    body: 'Send venues a questionnaire and compare cake-cutting fees, corkage, outdoor ceremony costs, check-in times and room discounts side by side.',
  },
  {
    title: 'Budget & Family Funding',
    body: 'Track pledges from both families against expenses across ten categories, with paid-to-date, remaining balance and your net surplus or gap.',
  },
  {
    title: 'A Checklist That Knows You',
    body: 'A categorized task plan tailored to your ceremony, honeymoon and decor choices, with due dates counted back from your wedding day.',
  },
  {
    title: 'Guests, RSVPs & Run-of-Show',
    body: 'Share one RSVP link, see dietary needs and accommodation at a glance, and keep the day-of timeline in one place.',
  },
]

export default async function HomePage() {
  const user = await getCurrentUser()

  return (
    <>
      <section className="relative overflow-hidden">
        <AmbientGlow />
        <Stagger immediate interval={0.12} className="relative mx-auto max-w-4xl px-6 pt-24 pb-20 text-center">
          <StaggerItem>
            <Float className="mx-auto w-fit">
              <Rings className="text-gold" size={64} />
            </Float>
          </StaggerItem>
          <StaggerItem as="p" className={`mt-6 ${eyebrowCls}`}>The Wedding Planning Workspace</StaggerItem>
          <StaggerItem>
            <h1 className="mt-6 font-serif text-5xl leading-[1.05] font-medium text-balance sm:text-7xl">
              Every detail of your day,
              <span className="block text-gold italic">beautifully in hand.</span>
            </h1>
          </StaggerItem>
          <StaggerItem className="mx-auto my-8 h-px w-16 bg-gold">{null}</StaggerItem>
          <StaggerItem as="p" className="mx-auto max-w-2xl font-serif text-xl leading-relaxed text-charcoal/80">
            Venues, budget, tasks, guests and the day-of timeline live in one calm space. Eve,
            your AI planning assistant, keeps an eye on all of it.
          </StaggerItem>
          <StaggerItem className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
            {user ? (
              <Link href="/dashboard" className={`${btnPrimary} min-w-64`}>
                Open your dashboard
              </Link>
            ) : (
              <>
                <Link href="/register" className={`${btnPrimary} min-w-64`}>
                  Start planning — it’s free
                </Link>
                <Link href="/admin/login?redirect=%2Fdashboard" className={`${btnSecondary} min-w-64`}>
                  Sign in
                </Link>
              </>
            )}
          </StaggerItem>
        </Stagger>
      </section>

      <Stagger as="section" className="mx-auto grid max-w-6xl gap-6 px-6 md:grid-cols-2">
        {[
          {
            eyebrow: 'For Couples',
            title: 'Planning our own wedding',
            body: 'One shared wedding workspace for you, your partner and anyone helping. Answer a few questions and get a tailored checklist, a budget that includes what each family is contributing, and a starter timeline.',
            href: '/register?type=couple',
            cta: 'Start as a couple',
          },
          {
            eyebrow: 'For Agencies',
            title: 'Running many weddings at once',
            body: 'A client portfolio with progress at a glance, separate data for each wedding, team and vendor access, and shareable venue questionnaires and RSVP forms for every client.',
            href: '/register?type=agency',
            cta: 'Start as an agency',
          },
        ].map((card) => (
          <StaggerItem as="article" key={card.eyebrow} className={`card-lift flex flex-col p-10 ${cardCls}`}>
            <p className={eyebrowCls}>{card.eyebrow}</p>
            <h2 className="mt-3 font-serif text-3xl font-medium">{card.title}</h2>
            <p className="mt-4 flex-1 leading-relaxed text-charcoal/70">{card.body}</p>
            {!user && (
              <Link href={card.href} className="group mt-8 self-start text-xs font-medium tracking-[0.2em] text-sage uppercase hover:text-gold">
                {card.cta} <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
              </Link>
            )}
          </StaggerItem>
        ))}
      </Stagger>

      <section className="mx-auto mt-24 max-w-6xl px-6">
        <Reveal className="text-center">
          <p className={eyebrowCls}>What’s inside</p>
          <h2 className="mt-3 font-serif text-4xl font-medium">Thoughtfully organised</h2>
        </Reveal>
        <Stagger as="ul" className="mt-12 grid gap-px overflow-hidden border border-linen bg-linen sm:grid-cols-2">
          {FEATURES.map((f, i) => (
            <StaggerItem as="li" key={f.title} className="bg-paper p-8 transition-colors duration-300 hover:bg-white">
              <span className="font-serif text-lg text-gold italic">0{i + 1}</span>
              <h3 className="mt-2 font-serif text-2xl font-medium">{f.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-charcoal/70">{f.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <Reveal as="section" className="mx-auto mt-24 max-w-3xl px-6 text-center">
        <p className={eyebrowCls}>Meet Eve</p>
        <h2 className="mt-3 font-serif text-4xl font-medium">Your always-on planning assistant</h2>
        <p className="mx-auto mt-5 max-w-xl font-serif text-xl leading-relaxed text-charcoal/75 italic">
          “You have €2,400 left to cover and two venues don’t allow outside wine. Shall I add a
          task to ask about corkage?”
        </p>
        <p className="mt-5 text-sm text-charcoal/75">
          Eve reads your live budget, venues, guests and tasks. She creates tasks, logs expenses
          and helps you draft vows and vendor emails.
        </p>
      </Reveal>
    </>
  )
}
