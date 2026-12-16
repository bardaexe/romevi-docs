// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A class's or group's page: its members by part, operators, what it inherits, its tables. */

import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/ui/badge';
import { classNames } from '@/lib/class-names';
import { Crumbs, DOC_COLUMN, PageTitle, PartTitle, Prose } from '@/layout/page-parts';
import { refUrl } from '@shared/names';
import { instanceOf } from '@shared/instance-names';
import type { ClassPage, Member } from '@shared/types';
import { CLASS_KIND, article } from './labels';
import { MemberView } from './member-view';
import { Examples, ParamTable, SeeAlso, sideBadges } from './parts';

const SECTIONS: { key: 'properties' | 'functions' | 'methods' | 'hooks' | 'page'; id: string; title: string; lead: (classPage: ClassPage) => string }[] = [
  { key: 'properties', id: 'properties', title: 'Properties', lead: (classPage) => `Read without a call, as ${holder(classPage)}.Name; they never change, and cannot be assigned.` },
  { key: 'functions', id: 'functions', title: 'Functions', lead: (classPage) => `Called on ${classPage.name} itself, with a dot: ${classPage.name}.Name(...).` },
  { key: 'methods', id: 'methods', title: 'Methods', lead: (classPage) => `Called on ${article(classPage.name).toLowerCase()} ${instanceOf(classPage.name)}, with a colon: ${instanceOf(classPage.name)}:Name(...).` },
  {
    key: 'hooks',
    id: 'hooks',
    title: 'Hooks',
    lead: () => 'Each takes a function, which runs as its own thread every time it happens, so it may wait. It returns a Handler; handler:Remove() takes it off.',
  },
  { key: 'page', id: 'page', title: 'In the page', lead: () => 'The page’s own JavaScript has a Nui object: what the page’s scripts call to talk to the resource.' },
];

const holder = (classPage: ClassPage) => (classPage.kind === 'group' ? classPage.name : instanceOf(classPage.name));

export function ClassView({ classPage }: { classPage: ClassPage }) {
  const kind = CLASS_KIND[classPage.kind];
  const sections = SECTIONS.filter((section) => classPage[section.key].length > 0);
  const toc: { id: string; title: string; members: Member[] }[] = [
    ...(classPage.call ? [{ id: 'call', title: 'Make one', members: [] }] : []),
    ...sections.map((section) => ({ id: section.id, title: section.title, members: classPage[section.key] })),
    ...(classPage.inherited.length ? [{ id: 'inherited', title: `From ${classPage.inherited.map((i) => i.from).join(', ')}`, members: [] }] : []),
    ...(classPage.shapes.length ? [{ id: 'tables', title: 'Tables', members: [] }] : []),
  ];
  return (
    <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-[minmax(0,780px)_220px]">
      <article className={classNames(DOC_COLUMN, 'xl:mx-0')}>
        <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/reference', label: 'Reference' }, { to: '/reference/class', label: 'Classes and groups' }, { label: classPage.name }]} />
        <PageTitle title={classPage.name} mono lead={<Prose inline html={classPage.summary} />}>
          {kind && <Badge tone={kind.tone}>{kind.one}</Badge>}
          {sideBadges(classPage.sides)}
          {classPage.extends.length > 0 && (
            <span className="text-secondary text-fg-3">
              builds on{' '}
              {classPage.extends.map((parentName, i) => (
                <span key={parentName}>
                  {i > 0 && ', '}
                  <Link to={`/reference/class/${parentName}`} className="font-mono text-accent-fg hover:underline">
                    {parentName}
                  </Link>
                </span>
              ))}
            </span>
          )}
        </PageTitle>
        {classPage.description && <Prose html={classPage.description} />}
        <Examples list={classPage.examples} />

        {classPage.call && (
          <>
            <PartTitle id="call">Make one</PartTitle>
            <MemberView member={classPage.call} classPage={classPage} plain />
          </>
        )}
        {classPage.operators.length > 0 && (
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
                  {classPage.operators.map((operator) => (
                    <tr key={operator.op + (operator.with ?? '')}>
                      <td>
                        <code className="font-mono text-[13px] whitespace-nowrap text-fg">{operator.with ? `${classPage.name} ${operator.symbol} ${operator.with}` : `${operator.symbol}${classPage.name}`}</code>
                      </td>
                      <td>
                        <code className="font-mono text-[13px] text-accent-fg">{operator.returns}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {sections.map((section) => (
          <section key={section.id}>
            <PartTitle id={section.id}>{section.title}</PartTitle>
            <p className="-mt-1 mb-2 text-secondary text-fg-3">{section.lead(classPage)}</p>
            {classPage[section.key].map((member) => (
              <MemberView key={member.id} member={member} classPage={classPage} />
            ))}
          </section>
        ))}

        {classPage.inherited.length > 0 && (
          <>
            <PartTitle id="inherited">From {classPage.inherited.map((i) => i.from).join(', ')}</PartTitle>
            {classPage.inherited.map((group) => (
              <div key={group.from} className="mb-5">
                <p className="mb-2 text-secondary text-fg-3">
                  {article(classPage.name)} {classPage.name} is {article(group.from).toLowerCase()}{' '}
                  <Link to={`/reference/class/${group.from}`} className="font-mono text-accent-fg hover:underline">
                    {group.from}
                  </Link>
                  : these work on it too.
                </p>
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {group.members.map((member) => (
                    <li key={member.id}>
                      <Link to={refUrl(member.id)} className="group flex flex-col gap-0.5 px-4 py-2 transition-colors hover:bg-fill-1 sm:flex-row sm:items-baseline sm:gap-4">
                        <code className="shrink-0 font-mono text-[13px] text-fg group-hover:text-accent-fg sm:w-[220px]">
                          {instanceOf(classPage.name)}
                          {member.kind === 'method' ? ':' : '.'}
                          {member.name}
                        </code>
                        <Prose inline html={member.summary} className="min-w-0 text-secondary text-fg-3" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </>
        )}

        {classPage.shapes.length > 0 && (
          <>
            <PartTitle id="tables">Tables</PartTitle>
            <p className="-mt-1 mb-2 text-secondary text-fg-3">Plain tables with named fields that these members take or give.</p>
            {classPage.shapes.map((shape) => (
              <section key={shape.id} id={`shape-${shape.name}`} className="scroll-mt-24 border-t border-line pt-5 pb-3">
                <h3 className="font-mono text-[16px] font-semibold text-fg">
                  <Link to={refUrl(shape.id)} className="hover:text-accent-fg">
                    {shape.name}
                  </Link>
                </h3>
                <Prose inline html={shape.summary} className="mt-1 mb-3 block text-body text-fg-2" />
                {shape.description && <Prose html={shape.description} className="mb-3" />}
                {shape.fields.length > 0 && <ParamTable params={shape.fields} kind="field" />}
              </section>
            ))}
          </>
        )}

        <SeeAlso ids={classPage.see} />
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
                {part.members.map((member) => (
                  <li key={member.id}>
                    <Link to={{ hash: member.anchor }} className="block truncate py-0.5 pl-6 font-mono text-[12px] leading-[17px] text-fg-3 hover:text-fg">
                      {member.name}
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
