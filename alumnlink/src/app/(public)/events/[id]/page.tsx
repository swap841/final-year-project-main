/**
 * FILE: src/app/(public)/events/[id]/page.tsx
 * PURPOSE: Event detail with live registration count and Register button for verified members.
 * TYPE: page
 * CALLED BY: /events list, notifications, EventForm redirect
 * CALLS: lib/supabase/server (events, event_registrations count), lib/permissions → getSession, components/jobs/ContentForms → RegisterButton
 * EXPORTS: default EventPage, generateMetadata
 * CONTROL FLOW: load (RLS) → session? → registered? → render
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { getSession } from '@/lib/permissions';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RegisterButton } from '@/components/jobs/ContentForms';
import { JsonLd } from '@/components/seo/JsonLd';
import { OG_IMAGE, metaDescription, siteUrl } from '@/lib/seo';
import { formatDateTime } from '@/lib/utils';
import type { EventRow } from '@/types/database';

const load = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('events').select('*, college:institutions(name)').eq('id', id).maybeSingle();
  return data as (EventRow & { college: { name: string } | null }) | null;
});

function isPublicEvent(ev: EventRow): boolean {
  return (ev.status === 'APPROVED' || ev.status === 'COMPLETED') && ev.visibility === 'PUBLIC';
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const ev = await load((await params).id);
  if (!ev) return { title: 'Event not found', robots: { index: false, follow: false } };
  const description = metaDescription(ev.description);
  return {
    title: ev.title,
    description,
    alternates: { canonical: `/events/${ev.id}` },
    openGraph: { title: ev.title, description, url: `/events/${ev.id}`, type: 'article', images: [OG_IMAGE] },
    ...(isPublicEvent(ev) ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const ev = await load((await params).id);
  if (!ev) notFound();
  const indexable = isPublicEvent(ev);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: ev.title,
    description: ev.description,
    startDate: ev.starts_at,
    ...(ev.ends_at ? { endDate: ev.ends_at } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: `${siteUrl()}/events/${ev.id}`,
    location: {
      '@type': 'Place',
      name: ev.location ?? ev.college?.name ?? 'Campus',
      address: {
        '@type': 'PostalAddress',
        addressLocality: ev.location ?? ev.college?.name ?? 'India',
        addressCountry: 'IN',
      },
    },
    ...(ev.college?.name ? { organizer: { '@type': 'Organization', name: ev.college.name } } : {}),
  };
  const session = await getSession();
  const supabase = await createClient();
  const [{ data: mine }, { data: count }] = await Promise.all([
    session ? supabase.from('event_registrations').select('event_id').eq('event_id', ev.id).eq('user_id', session.userId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.rpc('event_registration_count', { eid: ev.id }),
  ]);
  return (
    <div className="px-4 py-10">
      {indexable && <JsonLd data={jsonLd} />}
      <Card className="mx-auto max-w-3xl" data-testid="event-detail">
        <div className="flex flex-wrap items-start justify-between gap-3"><h1 className="text-headline-lg">{ev.title}</h1><StatusBadge status={ev.status} /></div>
        <div className="mt-3 flex flex-wrap gap-4 text-body-md text-on-surface-variant">
          <span className="flex items-center gap-1"><Icon name="schedule" className="text-[18px]" />{formatDateTime(ev.starts_at)}</span>
          {ev.location && <span className="flex items-center gap-1"><Icon name="location_on" className="text-[18px]" />{ev.location}</span>}
          <span className="flex items-center gap-1"><Icon name="school" className="text-[18px]" />{ev.college?.name}</span>
          <span className="flex items-center gap-1" data-testid="event-registration-count"><Icon name="group" className="text-[18px]" />{Number(count ?? 0)} registered</span>
        </div>
        <p className="mt-6 whitespace-pre-line text-body-lg">{ev.description}</p>
        <div className="mt-6">
          {ev.status !== 'APPROVED' ? <p className="text-body-sm text-on-surface-variant">Registration opens once the event is approved.</p>
            : session?.verified ? <RegisterButton eventId={ev.id} registered={!!mine} />
              : <Link href={session ? '/onboarding/pending' : `/login?next=/events/${ev.id}`} className={buttonVariants({ variant: 'secondary' })} data-testid="event-login-to-register">{session ? 'Get verified to register' : 'Sign in to register'}</Link>}
        </div>
      </Card>
    </div>
  );
}
