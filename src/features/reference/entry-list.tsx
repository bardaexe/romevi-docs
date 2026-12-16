// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /reference/:kind: the entries of one kind, by group. */

import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Crumbs, DOC_COLUMN, DocsNotFound, LoadFailed, PageSkeleton, PageTitle, Prose } from '@/layout/page-parts';
import { refUrl } from '@shared/names';
import { useReference } from '@/data/reference';
import { useDocMeta } from '@/layout/meta';
import type { RefEntry } from '@shared/types';
import { kindInfo, strip } from './labels';
import { FilterBox, GroupTitle, statusBadge } from './parts';

export function EntryList({ kind }: { kind: string }) {
  const info = kindInfo(kind);
  const { data, error, isPending } = useReference();
  const [filter, setFilter] = useState('');
  useDocMeta(info?.title ?? 'Reference', info ? `ROME VI ${info.title.toLowerCase()}: ${strip(info.description)}` : '', `/reference/${kind}`);
  const groups = useMemo(() => {
    if (!data || !info) return [];
    const lowerFilter = filter.trim().toLowerCase();
    const list = data.entries.filter((entry) => entry.kind === info.kind && (!lowerFilter || entry.name.toLowerCase().includes(lowerFilter) || entry.summary.toLowerCase().includes(lowerFilter)));
    const map = new Map<string, RefEntry[]>();
    for (const entry of list) {
      if (!map.has(entry.group)) map.set(entry.group, []);
      map.get(entry.group)!.push(entry);
    }
    for (const entries of map.values()) entries.sort((a, b) => a.name.localeCompare(b.name));
    return [...map];
  }, [data, info, filter]);

  if (!info) return <DocsNotFound what="part of the reference" />;
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/reference', label: 'Reference' }, { label: info.title }]} />
      <PageTitle title={info.title} lead={<Prose inline html={info.description} />} />
      <FilterBox value={filter} onChange={setFilter} placeholder={`Filter ${info.count} ${info.title.toLowerCase()}`} />
      {isPending ? (
        <PageSkeleton />
      ) : error ? (
        <LoadFailed error={error} />
      ) : groups.length === 0 ? (
        <p className="py-10 text-center text-body text-fg-3">Nothing matches.</p>
      ) : (
        groups.map(([group, entries]) => (
          <section key={group} className="mb-8">
            <GroupTitle>{group}</GroupTitle>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <Link to={refUrl(entry.id)} className="group flex flex-col gap-0.5 px-4 py-2.5 transition-colors hover:bg-fill-1 sm:flex-row sm:items-baseline sm:gap-4">
                    <span className="flex shrink-0 items-center gap-2 sm:w-[240px]">
                      <code className="truncate font-mono text-[13px] text-fg group-hover:text-accent-fg">{entry.name}</code>
                      {statusBadge(entry.status)}
                    </span>
                    <Prose inline html={entry.summary} className="min-w-0 text-secondary text-fg-3" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
