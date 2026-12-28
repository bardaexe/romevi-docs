// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /reference/:kind/:name */

import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { CodeBox, Crumbs, DOC_COLUMN, DocsNotFound, LoadFailed, PageSkeleton, PageTitle, PartTitle, Prose } from '@/layout/page-parts';
import { refUrl } from '@shared/names';
import { classByName, renamedTo, useReference } from '@/data/reference';
import { useDocMeta } from '@/layout/meta';
import { isMemberKind } from '@shared/names';
import { kindInfo, strip } from './labels';
import { Examples, ParamTable, Returns, SeeAlso, sideBadges, statusBadge } from './parts';

/** A kind in a page's title: the same name can be a setting and a command. */
const KIND_WORD: Record<string, string> = { command: 'console command', setting: 'server setting', shape: 'table', manifest: 'manifest key', global: 'Lua global' };

export function ReferenceEntry() {
  const { kind = '', name = '' } = useParams();
  // An id that is gone: the page of the one that took its place.
  const renamed = renamedTo(`ref:${kind}/${name}`);
  if (renamed) return <Navigate to={refUrl(renamed)} replace />;
  // A class's members live on its page.
  if (isMemberKind(kind) || kind === 'page') return <Navigate to={refUrl(`ref:${kind}/${name}`)} replace />;
  return <EntryView kind={kind} name={name} />;
}

function EntryView({ kind, name }: { kind: string; name: string }) {
  const { data, error, isPending } = useReference();
  const entry = data?.byId.get(`ref:${kind}/${name}`);
  // A link with the wrong kind (a setting linked as a command, say) goes to the one entry of
  // that name; a class's name to its page; a native's name to its page.
  const elsewhere = useMemo(() => {
    if (!data || entry) return null;
    if (classByName(name)) return `/reference/class/${name}`;
    const lower = name.toLowerCase();
    const same = [...data.byId.values()].filter((candidate) => candidate.name.toLowerCase() === lower);
    if (same.length === 1 && same[0]) return refUrl(same[0].id);
    if (same.length === 0 && (kind === 'native' || /^_?[A-Z0-9_]+$/.test(name))) return `/natives/${encodeURIComponent(name)}`;
    return null;
  }, [data, entry, kind, name]);
  const info = kindInfo(kind);
  useDocMeta(entry ? `${entry.name} (${KIND_WORD[kind] ?? kind})` : name, entry ? strip(entry.summary) : '', `/reference/${kind}/${name}`);

  if (isPending) return <PageSkeleton />;
  if (error) return <LoadFailed error={error} />;
  if (elsewhere) return <Navigate to={elsewhere} replace />;
  if (!entry || !info) return <DocsNotFound what="entry" />;

  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/reference', label: 'Reference' }, { to: `/reference/${info.kind}`, label: info.title }, { label: entry.name }]} />
      <PageTitle title={entry.name} mono lead={<Prose inline html={entry.summary} />}>
        {statusBadge(entry.status)}
        {sideBadges(entry.sides)}
      </PageTitle>

      {entry.signature && <CodeBox code={entry.signature} label={kind === 'command' ? 'Usage' : kind === 'setting' ? 'TOML' : 'Lua'} />}
      {entry.description && <Prose html={entry.description} className="mt-6" />}

      {entry.params.length > 0 && (
        <>
          <PartTitle>Parameters</PartTitle>
          <ParamTable params={entry.params} kind="param" />
        </>
      )}
      {entry.fields.length > 0 && (
        <>
          <PartTitle>{kind === 'command' ? 'Options' : 'Fields'}</PartTitle>
          <ParamTable params={entry.fields} kind={kind === 'command' ? 'option' : 'field'} />
        </>
      )}
      {entry.returns.length > 0 && (
        <>
          <PartTitle>Returns</PartTitle>
          <Returns list={entry.returns} />
        </>
      )}
      {entry.facts.length > 0 && (
        <dl className="mt-8 grid grid-cols-[minmax(110px,max-content)_1fr] gap-x-6 gap-y-2 rounded-lg border border-line p-4 text-body">
          {entry.facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-fg-3">{label}</dt>
              <dd className="min-w-0 text-fg-2">
                <Prose inline html={value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      <Examples list={entry.examples} />
      <SeeAlso ids={entry.see} />
      <div className="mt-12 flex justify-end border-t border-line pt-4 text-caption text-fg-4">
        <Link to={`/reference/${info.kind}`} className="flex items-center gap-1 hover:text-fg-2">
          All {info.title.toLowerCase()} <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}
