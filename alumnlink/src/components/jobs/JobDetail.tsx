/**
 * FILE: src/components/jobs/JobDetail.tsx
 * PURPOSE: Job detail card; apply link passes through safeUrl and opens with noopener/noreferrer/nofollow.
 * TYPE: component
 * CALLED BY: app/(public)/jobs/[id]/page.tsx, app/(app)/tpo/jobs/[id]/page.tsx
 * CALLS: lib/url-safety → safeUrl/EXTERNAL_LINK_PROPS, components/ui/*
 * EXPORTS: JobDetail
 * CONTROL FLOW: presentational
 * SIZE: small
 */
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { EXTERNAL_LINK_PROPS, safeUrl } from '@/lib/url-safety';
import { formatDate } from '@/lib/utils';
import type { Job } from '@/types/database';

export function JobDetail({ job, college, actions }: { job: Job; college?: string | null; actions?: ReactNode }) {
  const href = safeUrl(job.apply_url);
  return (
    <Card className="mx-auto max-w-3xl" data-testid="job-detail">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-headline-lg text-on-surface">{job.title}</h1>
          <p className="mt-1 text-body-lg text-on-surface-variant">{job.company}{college ? ` · via ${college}` : ''}</p>
        </div>
        <StatusBadge status={job.status} />
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-body-md text-on-surface-variant">
        {job.location && <span className="flex items-center gap-1"><Icon name="location_on" className="text-[18px]" />{job.location}</span>}
        {job.salary_range && <span className="flex items-center gap-1"><Icon name="payments" className="text-[18px]" />{job.salary_range}</span>}
        <span className="flex items-center gap-1"><Icon name="calendar_today" className="text-[18px]" />Posted {formatDate(job.created_at)}</span>
      </div>
      <p className="mt-6 whitespace-pre-line text-body-lg text-on-surface">{job.description}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {href && <a href={href} {...EXTERNAL_LINK_PROPS} className={buttonVariants({ variant: 'secondary' })} data-testid="job-apply-link">Apply <Icon name="open_in_new" className="text-[18px]" /></a>}
        {actions}
      </div>
    </Card>
  );
}
