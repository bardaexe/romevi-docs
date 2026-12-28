// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /natives/values: every list of flags and fixed values. */

import { useState } from 'react';
import { Link } from 'react-router';
import { Input } from '@/ui/input';
import { Crumbs, DOC_COLUMN, LoadFailed, PageSkeleton, PageTitle } from '@/layout/page-parts';
import { useDocFile } from '@/data/files';
import { useDocMeta } from '@/layout/meta';
import type { ValueListRow } from '@shared/types';
import { valueListUrl } from '@shared/value-lists';

export function ValueListsPage() {
  const file = useDocFile<ValueListRow[]>('values-index.json');
  const [query, setQuery] = useState('');
  useDocMeta('Flags and fixed values', 'The flags and fixed values GTA VI’s natives take, by list: numbers, names and meanings, and the natives that take each.', '/natives/values');
  if (file.isPending) return <PageSkeleton />;
  if (!file.data) return <LoadFailed error={file.error} />;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const lists = file.data.filter((list) => {
    const text = `${list.title} ${list.about} ${list.natives.join(' ')}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/natives', label: 'Game natives' }, { label: 'Flags and fixed values' }]} />
      <PageTitle
        title="Flags and fixed values"
        lead={
          <>
            What natives take where a number stands for something. A native’s page links the list of each parameter that has one.{' '}
            <Link to="/developers/natives#flags-and-fixed-values" className="text-accent-fg hover:underline">
              How flags are put together
            </Link>
            .
          </>
        }
      />
      <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="A list or a native: animation, SET_ENTITY_PROOFS…" aria-label="Search lists" />
      {lists.length === 0 && <p className="py-10 text-center text-body text-fg-3">No list matches.</p>}
      <ul className="mt-4 divide-y divide-line rounded-lg border border-line empty:hidden">
        {lists.map((list) => (
          <li key={list.id}>
            <Link to={valueListUrl(list.id)} className="group block px-4 py-3 hover:bg-fill-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="text-body font-medium text-fg group-hover:text-accent-fg">{list.title}</span>
                <span className="text-caption text-fg-4 tabular-nums">
                  {list.count.toLocaleString('en')} {list.kind === 'flags' ? 'flags' : 'values'}
                  {list.named < list.count && `, ${list.named.toLocaleString('en')} named`} · {list.natives.length} {list.natives.length === 1 ? 'native' : 'natives'}
                </span>
              </span>
              <span className="block text-secondary text-fg-3">{list.about}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
