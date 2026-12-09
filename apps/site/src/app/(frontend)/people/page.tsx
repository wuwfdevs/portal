import type { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { Eyebrow, SectionHeading } from '@/components/Kit'
import { Media } from '@/components/Media'
import { listPageRef } from '@/lib/analytics/pages'
import { listHref } from '@/lib/lists/route'
import { loadPeopleIndex } from '@/lib/people/load'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'People',
  description: 'The reporters, hosts and producers whose work WUWF publishes.',
  alternates: { canonical: '/people' },
}

/**
 * The people index: everyone credited on a published WUWF story, by surname, each linking to their page (`/people/<slug>`). A person
 * credited only on NPR or wire stories, or on nothing yet, is not listed (their page still works).
 */
export default async function PeopleIndexPage() {
  const people = await loadPeopleIndex()
  return (
    <div className="pb-20">
      <PageSeen page={listPageRef('people')} />
      <header className="container flex max-w-[60rem] flex-col gap-3 pt-8 md:pt-12">
        <div>
          <Eyebrow>WUWF Public Media</Eyebrow>
        </div>
        <SectionHeading as="h1" className="tracking-tight md:text-5xl" mark="blue">
          People
        </SectionHeading>
        <p className="font-serif text-xl text-ink-2">The reporters, hosts and producers whose work WUWF publishes.</p>
      </header>
      <div className="container mt-10">
        {people.length === 0 ? (
          <p className="text-lg text-ink-2">No one is listed yet.</p>
        ) : (
          <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {people.map((p) => (
              <li key={p.id}>
                <Link className="group flex min-h-11 items-center gap-4 hover:no-underline" href={listHref('person', p.slug)}>
                  {p.photo ? (
                    <span className="h-20 w-20 shrink-0 overflow-hidden rounded-full bg-surface-3">
                      <Media imgClassName="h-full w-full object-cover" resource={p.photo} size="80px" />
                    </span>
                  ) : (
                    <span aria-hidden="true" className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-surface-3 font-sans text-2xl font-bold text-ink-2">
                      {p.initials}
                    </span>
                  )}
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="font-serif text-xl font-semibold text-ink group-hover:underline group-hover:underline-offset-4">{p.name}</span>
                    {p.title && <span className="text-base text-ink-2">{p.title}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
