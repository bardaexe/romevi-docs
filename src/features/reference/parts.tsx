// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Parts shared by entries and members: badges, filters, types, tables, examples, links. */

import { Search } from 'lucide-react';
import { type ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/ui/badge';
import { Input } from '@/ui/input';
import { classNames } from '@/lib/class-names';
import { PartTitle, Prose } from '@/layout/page-parts';
import { refLabel, refUrl } from '@shared/names';
import type { Example, Param } from '@shared/types';
import { SIDE_LABEL } from './labels';

/** Retired (refused), ignored, read: a word and a tone. */
export function statusBadge(status: string | undefined) {
  switch (status) {
    case 'refused':
      return <Badge tone="danger">Retired</Badge>;
    case 'ignored':
      return <Badge tone="warn">Ignored</Badge>;
    case 'ignored-with-note':
      return <Badge tone="warn">Ignored, with a warning</Badge>;
    case 'read':
    case 'active':
      return null;
    default:
      return status ? <Badge>{status}</Badge> : null;
  }
}

export function sideBadges(sides: string[]) {
  return sides.map((side) => (
    <Badge key={side} tone={side === 'server' ? 'accent' : 'neutral'}>
      {SIDE_LABEL[side] ?? side}
    </Badge>
  ));
}

export function FilterBox({ value, onChange, placeholder }: { value: string; onChange: (newValue: string) => void; placeholder: string }) {
  return (
    <div className="relative mb-6">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-4" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label="Filter" className="pl-9" />
    </div>
  );
}

export function GroupTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-fg-4 uppercase">{children}</h2>;
}

/** A type made by the build: HTML, its classes and tables linked. */
function Type({ html, className }: { html: string; className?: string }) {
  return (
    <code className={classNames('font-mono text-[13px] text-accent-fg', className)}>
      <Prose inline html={html} className="doc-type" />
    </code>
  );
}

export function ParamTable({ params, kind }: { params: Param[]; kind: 'param' | 'field' | 'option' }) {
  return (
    <div className="doc-table">
      <table>
        <thead>
          <tr>
            <th>{kind === 'option' ? 'Option' : 'Name'}</th>
            <th>{kind === 'option' ? 'Value' : 'Type'}</th>
            <th className="w-full">What it is</th>
          </tr>
        </thead>
        <tbody>
          {params.map((parameter) => (
            <tr key={parameter.name}>
              <td>
                <code className="font-mono text-[13px] whitespace-nowrap text-fg">{parameter.name}</code>
                {parameter.optional && <span className="ml-1.5 text-caption text-fg-4">optional</span>}
              </td>
              <td>{parameter.type ? <Type html={parameter.type} className="whitespace-nowrap" /> : <span className="text-fg-4">—</span>}</td>
              <td>
                <Prose inline html={parameter.doc || '<span class="text-fg-4">—</span>'} className="text-fg-2" />
                {parameter.choices && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {parameter.choices.map((choice) => (
                      <code key={choice} className="rounded bg-fill-2 px-1.5 font-mono text-[12px] text-fg-2">
                        {choice}
                      </code>
                    ))}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Returns({ list }: { list: { type: string; name?: string; doc: string }[] }) {
  return (
    <ul className="space-y-2">
      {list.map((returnValue, i) => (
        <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Type html={returnValue.type} />
          {returnValue.name && <code className="font-mono text-[13px] text-fg">{returnValue.name}</code>}
          {returnValue.doc && <Prose inline html={returnValue.doc} className="text-body text-fg-2" />}
        </li>
      ))}
    </ul>
  );
}

/** A `see` id as a link with its name, natives included. */
export function RefLink({ id }: { id: string }) {
  const kind = id.slice('ref:'.length).split('/')[0];
  return (
    <Link to={refUrl(id)} className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 transition-colors hover:border-line-2 hover:bg-fill-1">
      <span className="text-[11px] text-fg-4">{kind}</span>
      <code className="font-mono text-[13px] text-fg">{refLabel(id)}</code>
    </Link>
  );
}

export function SeeAlso({ ids, small = false }: { ids: string[]; small?: boolean }) {
  if (!ids.length) return null;
  return (
    <>
      {small ? <SubTitle>See also</SubTitle> : <PartTitle>See also</PartTitle>}
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => (
          <RefLink key={id} id={id} />
        ))}
      </div>
    </>
  );
}

export function Examples({ list, small = false }: { list: Example[]; small?: boolean }) {
  if (!list.length) return null;
  const title = list.length > 1 ? 'Examples' : 'Example';
  return (
    <>
      {small ? <SubTitle>{title}</SubTitle> : <PartTitle>{title}</PartTitle>}
      <div className="space-y-5">
        {list.map((example, i) => (
          <div key={i}>
            <p className="mb-2 text-body font-medium text-fg-2">{example.title}</p>
            <Prose html={example.html} />
            {example.page && <Prose html={example.page} className="mt-3" />}
          </div>
        ))}
      </div>
    </>
  );
}

export function SubTitle({ children }: { children: ReactNode }) {
  return <h4 className="mt-6 mb-2 text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-fg-4 uppercase">{children}</h4>;
}
