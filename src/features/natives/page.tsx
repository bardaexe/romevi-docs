// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /natives/:name */

import { type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Badge } from '@/ui/badge';
import { CodeBox, CopyValue, Crumbs, DOC_COLUMN, DocsNotFound, LoadFailed, PageSkeleton, PageTitle, PartTitle, Prose } from '@/layout/page-parts';
import { useDocFile } from '@/data/files';
import { findNative, useNatives } from '@/data/natives';
import { useDocMeta } from '@/layout/meta';
import { nativeDomainUrl } from '@shared/native-domains';
import type { Native } from '@shared/types';
import { ConfidenceBadge, NativeDataCredit } from './badges';
import { callForms, giveIt } from './call-forms';
import { ParameterValues } from './parameter-values';

function LuaHighlighted({ code }: { code: string }) {
  // Strings and comments set apart, the rest plain.
  const parts: ReactNode[] = [];
  const pattern = /('[^']*'|--[^\n]*)/g;
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    parts.push(code.slice(last, match.index));
    parts.push(
      <span key={match.index} className={match[0].startsWith("'") ? 'hljs-string' : 'hljs-comment'}>
        {match[0]}
      </span>,
    );
    last = match.index! + match[0].length;
  }
  parts.push(code.slice(last));
  return <>{parts}</>;
}

/** What a refused native's page says: that it cannot be called, and by whom, never more. */
function refusalOf(refused: string): { badge: string; text: string } {
  switch (refused) {
    case 'framework':
      return { badge: 'Refused to resources', text: "Only ROME VI's own framework calls this native; a resource cannot." };
    case 'crash':
      return { badge: 'Not available to resources', text: 'This native is not available to resources.' };
    default:
      return { badge: 'Cannot be called: it has no name', text: 'Nobody has named this native yet, and one without a name cannot be called.' };
  }
}

export function NativePage() {
  const { name = '' } = useParams();
  const natives = useNatives();
  const row = natives.data ? findNative(natives.data, name) : undefined;
  const file = useDocFile<Native[]>(row ? `natives/${row.domain}.json` : null);
  const native = file.data?.find((candidate) => candidate.name === row?.name);
  useDocMeta(
    row ? `${row.name}: GTA VI native` : name,
    row ? `${row.name}: a GTA VI native (${row.domain}). Parameters, result and how to call it from a ROME VI server script.` : '',
    `/natives/${row?.name ?? name}`,
  );

  if (natives.isPending || (row && file.isPending)) return <PageSkeleton />;
  if (natives.error || file.error) return <LoadFailed error={natives.error ?? file.error} />;
  if (!row || !native) return <DocsNotFound what="native" />;

  const declaration = `${native.returns} ${native.name}(${native.params.map((parameter) => `${parameter.type} ${parameter.name}`).join(', ')});`;
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/natives', label: 'Game natives' }, { to: nativeDomainUrl(native.domain), label: native.domain }, { label: native.name }]} />
      <PageTitle title={native.name} mono>
        <ConfidenceBadge confidence={native.confidence} />
        {native.documented && <Badge tone="ok">Fully documented</Badge>}
        {native.refused && <Badge tone="danger">{refusalOf(native.refused).badge}</Badge>}
        {native.examples.length > 0 && <Badge>Example</Badge>}
      </PageTitle>

      <div className="flex flex-wrap gap-2">
        <CopyValue value={`Native.${native.domain}`} label="Domain" />
        <CopyValue value={native.hash} label="Hash" />
      </div>

      {native.refused ? (
        <p className="mt-6 text-body text-fg-2">
          {refusalOf(native.refused).text} It is listed so that its hash can be looked up.
        </p>
      ) : (
        <>
          <PartTitle>How to call it</PartTitle>
          <div className="space-y-5">
            {callForms(native).map((form) => (
              <div key={form.label}>
                <CodeBox code={form.code} label={form.label}>
                  <LuaHighlighted code={form.code} />
                </CodeBox>
                <p className="mt-1.5 text-secondary text-fg-3">{form.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-secondary text-fg-3">
            From the server, <code className="font-mono text-fg-2">player</code> is a{' '}
            <Link to="/reference/class/Player" className="font-mono text-accent-fg hover:underline">
              Player
            </Link>
            , and the native runs in that player’s game. A <code className="font-mono text-fg-2">Player</code>, <code className="font-mono text-fg-2">Vehicle</code>, <code className="font-mono text-fg-2">Ped</code> or{' '}
            <code className="font-mono text-fg-2">Object</code> may be given where the native takes an entity. To do something to every player, loop over{' '}
            <Link to="/reference/class/Player#function-All" className="font-mono text-accent-fg hover:underline">
              Player.All()
            </Link>
            .
          </p>
        </>
      )}
      <div className="mt-6">
        <CodeBox code={declaration} label="Declaration" />
      </div>

      <PartTitle>Parameters</PartTitle>
      {native.params.length === 0 ? (
        <p className="text-body text-fg-3">None.</p>
      ) : (
        <div className="doc-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th className="w-full">Give it</th>
              </tr>
            </thead>
            <tbody>
              {native.params.map((parameter, i) => (
                <tr key={i}>
                  <td>
                    <code className="font-mono text-[13px] text-fg">{parameter.name}</code>
                  </td>
                  <td>
                    <code className="font-mono text-[13px] whitespace-nowrap text-accent-fg">{parameter.type}</code>
                  </td>
                  <td className="text-fg-2">
                    {giveIt(parameter)}
                    <ParameterValues parameter={parameter} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PartTitle>Returns</PartTitle>
      <code className="font-mono text-[13px] text-accent-fg">{native.returns}</code>
      {native.returns !== 'void' && <span className="ml-3 text-body text-fg-2">{giveIt({ name: '', type: native.returns }, true)}</span>}

      <dl className="mt-8 grid grid-cols-[minmax(110px,max-content)_1fr] gap-x-6 gap-y-2 rounded-lg border border-line p-4 text-body">
        <dt className="text-fg-3">Domain</dt>
        <dd>
          <Link to={nativeDomainUrl(native.domain)} className="font-mono text-accent-fg hover:underline">
            Native.{native.domain}
          </Link>
        </dd>
        <dt className="text-fg-3">Name known by</dt>
        <dd className="font-mono text-[13px] text-fg-2">{native.confidence}</dd>
        {native.aliases.length > 0 && (
          <>
            <dt className="text-fg-3">Older names</dt>
            <dd className="text-fg-2">
              <span className="font-mono text-[13px]">{native.aliases.join(', ')}</span>
              <span className="block text-secondary text-fg-3">Search finds it by these; only {native.name} can be called.</span>
            </dd>
          </>
        )}
        <dt className="text-fg-3">Runs</dt>
        <dd className="text-fg-2">{native.refused ? 'No: ROME VI refuses it' : 'Yes'}</dd>
      </dl>

      {native.examples.length > 0 && (
        <>
          <PartTitle>{native.examples.length > 1 ? 'Examples' : 'Example'}</PartTitle>
          <div className="space-y-5">
            {native.examples.map((example, i) => (
              <div key={i}>
                <h3 className="mb-2 text-body font-medium text-fg-2">{example.title}</h3>
                <Prose html={example.html} />
              </div>
            ))}
          </div>
        </>
      )}
      <p className="mt-12 border-t border-line pt-4 text-caption text-fg-4">
        Arguments are checked against this signature before anything runs or is sent: a wrong count or type raises at once. Where a class does the same thing (health, armour, weapons,
        positions, seats), use the class: a native changes one game, the class changes what the server keeps and every game agrees.
      </p>
      <NativeDataCredit />
    </div>
  );
}
