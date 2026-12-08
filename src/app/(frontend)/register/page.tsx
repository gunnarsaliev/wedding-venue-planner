import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { eyebrowCls } from '@/components/ui/styles'
import { getCurrentUser } from '@/lib/session'

import { RegisterForm } from './RegisterForm'

export const metadata: Metadata = { title: 'Create your account' }

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>
}) {
  if (await getCurrentUser()) redirect('/dashboard')
  const { type } = await searchParams

  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6 sm:pt-16">
      <header className="text-center">
        <p className={eyebrowCls}>Create your account</p>
        <h1 className="mt-5 font-serif text-4xl font-medium sm:text-5xl">Let’s begin</h1>
        <div className="mx-auto my-7 h-px w-16 bg-gold" />
        <p className="mx-auto max-w-md font-serif text-lg text-charcoal/70">
          Tell us who’s planning, and we’ll set up the right workspace for you.
        </p>
      </header>
      <div className="mt-10 border border-linen bg-paper p-5 shadow-[0_8px_24px_-18px_rgb(35_33_32/0.25)] sm:mt-12 sm:p-10">
        <RegisterForm initialType={type === 'agency' || type === 'couple' ? type : undefined} />
      </div>
    </div>
  )
}
