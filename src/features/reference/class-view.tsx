// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A class's or group's page: its members by part, operators, what it inherits, its tables. */

import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/ui/badge';
import { cn } from '@/lib/cn';
import { Crumbs, DOC_COLUMN, PageTitle, PartTitle, Prose } from '@/layout/page-parts';
import { refUrl } from '@shared/names';
import { instanceOf } from '@shared/instance-names';
import type { ClassPage, Member } from '@shared/types';
import { CLASS_KIND, article } from './labels';
import { MemberView } from './member-view';
import { Examples, ParamTable, SeeAlso, sideBadges } from './parts';

const SECTIONS: { key: 'properties' | 'functions' | 'methods' | 'hooks' | 'page'; id: string; title: string; lead: (c: ClassPage) => string }[] = [
  { key: 'properties', id: 'properties', title: 'Properties', lead: (c) => `Read without a call, as ${holder(c)}.Name; they never change, and cannot be assigned.` },
  { key: 'functions', id: 'functions', title: 'Functions', lead: (c) => `Called on ${c.name} itself, with a dot: ${c.name}.Name(...).` },
  { key: 'methods', id: 'methods', title: 'Methods', lead: (c) => `Called on ${article(c.name).toLowerCase()} ${instanceOf(c.name)}, with a colon: ${instanceOf(c.name)}:Name(...).` },
  {
    key: 'hooks',
    id: 'hooks',
    title: 'Hooks',
    lead: () => 'Each takes a function, which runs as its own thread every time it happens, so it may wait. It returns a Handler; handler:Remove() takes it off.',
  },
  { key: 'page', id: 'page', title: 'In the page', lead: () => 'The page’s own JavaScript has a Nui object: what the page’s scripts call to talk to the resource.' },
];

const holder = (c: ClassPage) => (c.kind === 'group' ? c.name : instanceOf(c.name));

export function ClassView({ cls }: { cls: ClassPage }) {
  const kind = CLASS_KIND[cls.kind];
  const sections = SECTIONS.filter((s) => cls[s.key].length > 0);
  const toc: { id: string; title: string; members: Member[] }[] = [
    ...(cls.call ? [{ id: 'call', title: 'Make one', members: [] }] : []),
    ...sections.map((s) => ({ id: s.id, title: s.title, members: cls[s.key] })),
    ...(cls.inherited.length ? [{ id: 'inherited', title: `From ${cls.inherited.map((i) => i.from).join(', ')}`, members: [] }] : []),
    ...(cls.shapes.length ? [{ id: 'tables', title: 'Tables', members: [] }] : []),
  ];
  return (
    <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-[minmax(0,780px)_220px]">
      <article className={cn(DOC_COLUMN, 'xl:mx-0')}>
        <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/reference', label: 'Reference' }, { to: '/reference/class', label: 'Classes and groups' }, { label: cls.name }]} />
        <PageTitle title={cls.name} mono lead={<Prose inline html={cls.summary} />}>
          {kind && <Badge tone={kind.tone}>{kind.one}</Badge>}
          {sideBadges(cls.sides)}
          {cls.extends.length > 0 && (
            <span className="text-secondary text-fg-3">
              builds on{' '}
              {cls.extends.map((e, i) => (
                <span key={e}>
                  {i > 0 && ', '}
                  <Link to={`/reference/class/${e}`} className="font-mono text-accent-fg hover:underline">
                    {e}
                  </Link>
                </span>
              ))}
            </span>
          )}
        </PageTitle>
        {cls.description && <Prose html={cls.description} />}
        <Examples list={cls.examples} />

        {cls.call && (
          <>
            <PartTitle id="call">Make one</PartTitle>
            <MemberView m={cls.call} cls={cls} plain />
          </>
        )}
        {cls.operators.length > 0 && (
          <>
            <PartTitle id="operators">Operators</PartTitle>
            <div className="doc-table">
              <table>
                <thead>
                  <tr>
                    <th>Written</th>
                    <th className="w-full">Gives</th>
                  </tr>
                </thead>
                <tbody>
                  {cls.operators.map((o) => (
                    <tr key={o.op + (o.with ?? '')}>
                      <td>
                        <code className="font-mono text-[13px] whitespace-nowrap text-fg">{o.with ? `${cls.name} ${o.symbol} ${o.with}` : `${o.symbol}${cls.name}`}</code>
                      </td>
                      <td>
                        <code className="font-mono text-[13px] text-accent-fg">{o.returns}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {sections.map((s) => (
          <section key={s.id}>
            <PartTitle id={s.id}>{s.title}</PartTitle>
            <p className="-mt-1 mb-2 text-secondary text-fg-3">{s.lead(cls)}</p>
            {cls[s.key].map((m) => (
              <MemberView key={m.id} m={m} cls={cls} />
            ))}
          </section>
        ))}

        {cls.inherited.length > 0 && (
          <>
            <PartTitle id="inherited">From {cls.inherited.map((i) => i.from).join(', ')}</PartTitle>
            {cls.inherited.map((group) => (
              <div key={group.from} className="mb-5">
                <p className="mb-2 text-secondary text-fg-3">
                  {article(cls.name)} {cls.name} is {article(group.from).toLowerCase()}{' '}
                  <Link to={`/reference/class/${group.from}`} className="font-mono text-accent-fg hover:underline">
                    {group.from}
                  </Link>
                  : these work on it too.
                </p>
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {group.members.map((m) => (
                    <li key={m.id}>
                      <Link to={refUrl(m.id)} className="group flex flex-col gap-0.5 px-4 py-2 transition-colors hover:bg-fill-1 sm:flex-row sm:items-baseline sm:gap-4">
                        <code className="shrink-0 font-mono text-[13px] text-fg group-hover:text-accent-fg sm:w-[220px]">
                          {instanceOf(cls.name)}
                          {m.kind === 'method' ? ':' : '.'}
                          {m.name}
                        </code>
                        <Prose inline html={m.summary} className="min-w-0 text-secondary text-fg-3" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </>
        )}

        {cls.shapes.length > 0 && (
          <>
            <PartTitle id="tables">Tables</PartTitle>
            <p className="-mt-1 mb-2 text-secondary text-fg-3">Plain tables with named fields that these members take or give.</p>
            {cls.shapes.map((s) => (
              <section key={s.id} id={`shape-${s.name}`} className="scroll-mt-24 border-t border-line pt-5 pb-3">
                <h3 className="font-mono text-[16px] font-semibold text-fg">
                  <Link to={refUrl(s.id)} className="hover:text-accent-fg">
                    {s.name}
                  </Link>
                </h3>
                <Prose inline html={s.summary} className="mt-1 mb-3 block text-body text-fg-2" />
                {s.description && <Prose html={s.description} className="mb-3" />}
                {s.fields.length > 0 && <ParamTable params={s.fields} kind="field" />}
              </section>
            ))}
          </>
        )}

        <SeeAlso ids={cls.see} />
        <div className="mt-12 flex justify-end border-t border-line pt-4 text-caption text-fg-4">
          <Link to="/reference/class" className="flex items-center gap-1 hover:text-fg-2">
            All classes and groups <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </article>
      <ClassToc toc={toc} />
    </div>
  );
}

/** "On this page", beside the class on wide screens: its parts and their members. */
function ClassToc({ toc }: { toc: { id: string; title: string; members: Member[] }[] }) {
  if (toc.length < 2 && !toc[0]?.members.length) return null;
  return (
    <nav aria-label="On this page" className="sticky top-24 hidden max-h-[calc(100dvh-120px)] overflow-y-auto pt-[136px] pb-8 xl:block">
      <div className="text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-fg-4 uppercase">On this page</div>
      <ul className="mt-3 space-y-1.5 border-l border-line">
        {toc.map((part) => (
          <li key={part.id}>
            <Link to={{ hash: part.id }} className="-ml-px block border-l border-transparent py-0.5 pl-3.5 text-[13px] leading-[18px] text-fg-2 hover:text-fg">
              {part.title}
            </Link>
            {part.members.length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {part.members.map((m) => (
                  <li key={m.id}>
                    <Link to={{ hash: m.anchor }} className="block truncate py-0.5 pl-6 font-mono text-[12px] leading-[17px] text-fg-3 hover:text-fg">
                      {m.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
