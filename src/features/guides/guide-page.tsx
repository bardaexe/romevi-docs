// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { classNames } from '@/lib/class-names';
import { Crumbs, DOC_COLUMN, DocsNotFound, LoadFailed, PageSkeleton, PageTitle, Prose } from '@/layout/page-parts';
import { manifest, useDocFile } from '@/data/files';
import { guideByPath, neighbours } from '@/data/guides';
import { useDocMeta } from '@/layout/meta';
import type { GuideData, GuideRef, Heading } from '@shared/types';

/** Hex digits of a commit shown as its short hash, as git shows it. */
const SHORT_COMMIT_LENGTH = 7;

const AUDIENCE: Record<string, string> = { owners: 'Server owners', developers: 'Script developers', players: 'Players' };

/** "On this page", beside the guide on wide screens; the part being read is lit. */
function OnThisPage({ headings }: { headings: Heading[] }) {
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    const elements = headings.map((heading) => document.getElementById(heading.id)).filter((element): element is HTMLElement => !!element);
    if (!elements.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setCurrent(visible[0].target.id);
      },
      { rootMargin: '-80px 0px -70% 0px' },
    );
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [headings]);
  if (headings.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-24 hidden max-h-[calc(100dvh-120px)] overflow-y-auto pt-[136px] xl:block">
      <div className="text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-fg-4 uppercase">On this page</div>
      <ul className="mt-3 space-y-1.5 border-l border-line">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              className={classNames(
                '-ml-px block border-l py-0.5 text-[13px] leading-[18px] transition-colors',
                heading.level === 3 ? 'pl-6' : 'pl-3.5',
                current === heading.id ? 'border-accent text-fg' : 'border-transparent text-fg-3 hover:text-fg-2',
              )}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function PrevNext({ guide }: { guide: GuideRef }) {
  const { previous, next } = neighbours(guide);
  if (!previous && !next) return null;
  const card = 'group flex min-w-0 flex-1 flex-col gap-1 rounded-lg border border-line px-4 py-3 transition-colors hover:border-line-2 hover:bg-fill-1';
  return (
    <nav aria-label="Previous and next" className="mt-14 flex flex-col gap-3 sm:flex-row">
      {previous ? (
        <Link to={previous.url} className={card}>
          <span className="flex items-center gap-1 text-caption text-fg-4">
            <ArrowLeft className="size-3.5" /> Previous
          </span>
          <span className="truncate text-body font-medium text-fg group-hover:text-accent-fg">{previous.title}</span>
        </Link>
      ) : (
        <span className="hidden flex-1 sm:block" />
      )}
      {next && (
        <Link to={next.url} className={classNames(card, 'sm:items-end sm:text-right')}>
          <span className="flex items-center gap-1 text-caption text-fg-4">
            Next <ArrowRight className="size-3.5" />
          </span>
          <span className="truncate text-body font-medium text-fg group-hover:text-accent-fg">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}

export function GuidePage() {
  const params = useParams();
  const guide = guideByPath(params['*'] ?? '');
  if (!guide) return <DocsNotFound />;
  return <Guide key={guide.url} guide={guide} />;
}

function Guide({ guide }: { guide: GuideRef }) {
  const { data, error, isPending } = useDocFile<GuideData>(guide.file);
  useDocMeta(guide.path ? guide.title : '', guide.description, guide.url);
  const crumbs: { to?: string; label: string }[] = [{ to: '/', label: 'Docs' }];
  if (AUDIENCE[guide.audience]) crumbs.push({ to: `/${guide.audience}`, label: AUDIENCE[guide.audience]! });
  if (guide.section && guide.path) crumbs.push({ label: guide.section });

  return (
    <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-[minmax(0,780px)_200px]">
      <article className={classNames(DOC_COLUMN, 'xl:mx-0')}>
        {guide.path ? <Crumbs items={crumbs} /> : <div className="pt-8 lg:pt-10" />}
        <PageTitle title={guide.title} lead={guide.description} />
        {isPending ? <PageSkeleton /> : error ? <LoadFailed error={error} /> : <Prose html={data!.html} />}
        <PrevNext guide={guide} />
        {manifest.source.commit && guide.path !== 'ai' && (
          <p className="mt-10 text-caption text-fg-4">
            From romevi-server <code className="font-mono">{manifest.source.commit.slice(0, SHORT_COMMIT_LENGTH)}</code>
            {manifest.source.date && <> · {new Date(manifest.source.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</>}
          </p>
        )}
      </article>
      {data && <OnThisPage headings={data.headings} />}
    </div>
  );
}
