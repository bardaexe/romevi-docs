// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /natives/values/:id: one list of flags or fixed values. */

import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Badge } from '@/ui/badge';
import { Input } from '@/ui/input';
import { CodeBox, CopyValue, Crumbs, DOC_COLUMN, DocsNotFound, LoadFailed, PageSkeleton, PageTitle, PartTitle } from '@/layout/page-parts';
import { useDocFile } from '@/data/files';
import { useDocMeta } from '@/layout/meta';
import type { ListValue, ValueList, ValueListRow } from '@shared/types';
import { isInCatalog, listExample, nameInWords, scriptValue, sharedPrefix, valueListUrl } from '@shared/value-lists';

/** Lists longer than this have a search field. */
const SEARCHED_FROM = 12;

export function ValueListPage() {
  const { id = '' } = useParams();
  const index = useDocFile<ValueListRow[]>('values-index.json');
  const row = index.data?.find((list) => list.id === id);
  const file = useDocFile<ValueList>(row && !isInCatalog(id) ? `values/${id}.json` : null);
  useDocMeta(row?.title ?? id, row ? `${row.title} of GTA VI’s natives: ${row.about}` : '', `/natives/values/${id}`);
  if (index.isPending) return <PageSkeleton />;
  if (index.error) return <LoadFailed error={index.error} />;
  if (!row) return <DocsNotFound what="list" />;
  if (isInCatalog(id)) return <Navigate replace to={valueListUrl(id)} />;
  if (file.isPending) return <PageSkeleton />;
  if (!file.data) return <LoadFailed error={file.error} />;
  const list = file.data;
  const example = listExample(list);
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/natives', label: 'Game natives' }, { to: '/natives/values', label: 'Flags and fixed values' }, { label: list.title }]} />
      <PageTitle title={list.title} lead={list.about}>
        <Badge>{{ flags: 'Flags', values: 'Numbers', names: 'Names' }[list.kind]}</Badge>
      </PageTitle>
      {example && (
        <>
          <CodeBox code={example} label="Lua" />
          <p className="mt-2 text-secondary text-fg-3">
            {{ flags: 'Join flags with |; 0 is none of them.', values: 'The native takes one number of the list.', names: 'The native takes the name as a string.' }[list.kind]}
          </p>
        </>
      )}
      <UsedBy list={list} />
      <PartTitle>{list.kind === 'flags' ? 'Flags' : 'Values'}</PartTitle>
      <Values key={list.id} list={list} />
    </div>
  );
}

function UsedBy({ list }: { list: ValueList }) {
  if (!list.uses.length && !list.members.length) return null;
  return (
    <>
      <PartTitle>Taken by</PartTitle>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
        {list.members.map((member) => (
          <li key={member.url}>
            <Link to={member.url} className="font-mono text-[13px] text-accent-fg hover:underline">
              {member.name}
            </Link>
          </li>
        ))}
        {list.uses.map((use) => (
          <li key={`${use.native}.${use.parameter}`} className="min-w-0">
            <Link to={`/natives/${use.native}`} className="font-mono text-[13px] break-all text-accent-fg hover:underline">
              {use.native}
            </Link>{' '}
            <span className="text-caption text-fg-4">
              {use.parameter}
              {use.sure === 'concluded' && ', concluded'}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Values({ list }: { list: ValueList }) {
  const [query, setQuery] = useState('');
  const prefix = sharedPrefix(list.values.flatMap((value) => value.name ?? []));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = (value: ListValue) => `${value.value} ${scriptValue(list.kind, value)} ${value.name ?? ''} ${nameInWords(value.name ?? '')} ${value.meaning ?? ''}`.toLowerCase();
  const shown = list.values.filter((value) => words.every((word) => text(value).includes(word)));
  return (
    <>
      {list.values.length > SEARCHED_FROM && <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="A name, a word or a number" aria-label={`Search ${list.title.toLowerCase()}`} className="mb-3" />}
      <div className="doc-table">
        <table>
          <thead>
            <tr>
              {list.kind === 'flags' && <th>Bit</th>}
              <th>{list.kind === 'names' ? 'Number' : 'Value'}</th>
              <th className="w-full">Name and meaning</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((value) => (
              <tr key={value.value}>
                {list.kind === 'flags' && <td className="text-fg-3 tabular-nums">{value.value}</td>}
                <td>{list.kind === 'names' ? <span className="font-mono text-[13px] text-fg-3">{value.value}</span> : <CopyValue value={scriptValue(list.kind, value)} />}</td>
                <td>
                  <ValueName value={value} prefix={prefix} copied={list.kind === 'names'} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length === 0 && <p className="py-6 text-center text-body text-fg-3">Nothing matches.</p>}
    </>
  );
}

function ValueName({ value, prefix, copied }: { value: ListValue; prefix: string; copied: boolean }) {
  if (!value.name) return <span className="text-fg-3">{value.meaning ?? 'Meaning not known yet'}</span>;
  const label = nameInWords(value.name, prefix);
  return (
    <>
      {label !== value.name && <span className="text-fg">{label} </span>}
      {copied ? <CopyValue value={value.name} /> : <code className="font-mono text-[13px] break-all text-fg-3">{value.name}</code>}
      {value.sure === 'concluded' && <span className="text-caption text-fg-4"> · concluded</span>}
      {value.meaning && <span className="block text-secondary text-fg-3">{value.meaning}</span>}
    </>
  );
}
