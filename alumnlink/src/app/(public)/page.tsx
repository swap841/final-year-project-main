/**
 * FILE: src/app/(public)/page.tsx
 * PURPOSE: Landing page — Hero (3D), live Stats, HowItWorks, RoleShowcase, Testimonial, CTA (+ Navbar/Footer from layout = 8 sections).
 * TYPE: page
 * CALLED BY: GET /
 * CALLS: lib/supabase/queries/stats → getPublicStats (public_stats RPC), lib/supabase/admin (platform_settings 'landing_testimonial'), components/landing/*
 * EXPORTS: default LandingPage, generateMetadata, revalidate
 * CONTROL FLOW: 1. ISR every 60 s → 2. fetch stats + testimonial in parallel (errors → null) → 3. render sections
 * SIZE: small
 */
import type { Metadata } from 'next';
import { Hero } from '@/components/landing/Hero';
import { CTABanner, HowItWorks, RoleShowcase, Stats, Testimonial, type TestimonialData } from '@/components/landing/Sections';
import { JsonLd } from '@/components/seo/JsonLd';
import { getPublicStats } from '@/lib/supabase/queries/stats';
import { OG_IMAGE, SITE_NAME, SITE_TITLE, siteUrl } from '@/lib/seo';
import { unstable_cache } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const title = SITE_TITLE;
  const description = 'Faculty-verified networking for students and alumni. Mentorship, referrals, jobs, events and giving back.';
  return {
    // absolute: the root template would otherwise append "· AlumnLink" a second time.
    title: { absolute: title },
    description,
    alternates: { canonical: '/' },
    openGraph: { title, description, url: '/', type: 'website', locale: 'en_IN', siteName: SITE_NAME, images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE.url] },
  };
}

// Phase 3: cached 60 s like the stats — this was a service-role query on every landing render.
const getTestimonial = unstable_cache(async (): Promise<TestimonialData | null> => {
  try {
    const { data } = await createAdminClient().from('platform_settings').select('value').eq('key', 'landing_testimonial').maybeSingle();
    const v = data?.value as Partial<TestimonialData> | undefined;
    return v?.quote && v.name && v.role ? { quote: v.quote, name: v.name, role: v.role } : null;
  } catch {
    return null;
  }
}, ['landing_testimonial'], { revalidate: 60 });

export default async function LandingPage() {
  const [stats, testimonial] = await Promise.all([getPublicStats(), getTestimonial()]);
  const base = siteUrl();
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: base,
      logo: `${base}/icon-512.png`,
      description: 'Faculty-verified alumni network for Indian colleges — jobs, events, mentorship and giving back.',
    },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: base },
  ];
  return (
    <>
      <JsonLd data={jsonLd} />
      <Hero />
      <Stats stats={stats} />
      <HowItWorks />
      <RoleShowcase />
      <Testimonial data={testimonial} />
      <CTABanner colleges={stats?.colleges ?? null} />
    </>
  );
}
