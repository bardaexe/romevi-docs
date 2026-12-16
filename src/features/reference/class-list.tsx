// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /reference/class: every class and group. */

import { useState } from 'react';
import { Link } from 'react-router';
import { Crumbs, DOC_COLUMN, PageTitle, Prose } from '@/layout/page-parts';
import { manifest } from '@/data/files';
import { useDocMeta } from '@/layout/meta';
import type { ClassInfo } from '@shared/types';
import { CLASS_KIND, classGroups, kindInfo, strip } from './labels';
import { FilterBox, GroupTitle } from './parts';

function memberCount(classInfo: ClassInfo) {
  const parts: string[] = [];
  const counts = classInfo.counts;
  if (counts.function) parts.push(`${counts.function} function${counts.function > 1 ? 's' : ''}`);
  if (counts.method) parts.push(`${counts.method} method${counts.method > 1 ? 's' : ''}`);
  if (counts.property) parts.push(`${counts.property} propert${counts.property > 1 ? 'ies' : 'y'}`);
  if (counts.hook) parts.push(`${counts.hook} hook${counts.hook > 1 ? 's' : ''}`);
  return parts.join(' · ');
}

export function ClassList() {
  const info = kindInfo('class')!;
  const [filter, setFilter] = useState('');
  useDocMeta(info.title, `ROME VI’s scripting API: ${strip(info.description)}`, '/reference/class');
  const lowerFilter = filter.trim().toLowerCase();
  const groups = classGroups(manifest.classes.filter((classInfo) => !lowerFilter || classInfo.name.toLowerCase().includes(lowerFilter) || strip(classInfo.summary).toLowerCase().includes(lowerFilter)));
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/reference', label: 'Reference' }, { label: info.title }]} />
      <PageTitle title={info.title} lead={<Prose inline html={info.description} />} />
      <FilterBox value={filter} onChange={setFilter} placeholder={`Filter ${manifest.classes.length} classes and groups`} />
      {groups.length === 0 ? (
        <p className="py-10 text-center text-body text-fg-3">Nothing matches. Search (Ctrl K) finds members too: GetHealth, Player:Spawn.</p>
      ) : (
        groups.map(([kind, list]) => (
          <section key={kind} className="mb-8">
            <GroupTitle>{CLASS_KIND[kind]?.many ?? kind}</GroupTitle>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {list.map((classInfo) => (
                <li key={classInfo.name}>
                  <Link to={`/reference/class/${classInfo.name}`} className="group flex flex-col gap-0.5 px-4 py-2.5 transition-colors hover:bg-fill-1 sm:flex-row sm:items-baseline sm:gap-4">
                    <span className="flex shrink-0 items-center gap-2 sm:w-[200px]">
                      <code className="truncate font-mono text-[13px] text-fg group-hover:text-accent-fg">{classInfo.name}</code>
                    </span>
                    <span className="min-w-0">
                      <Prose inline html={classInfo.summary} className="text-secondary text-fg-3" />
                      <span className="block text-caption text-fg-4">{memberCount(classInfo)}</span>
                    </span>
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
