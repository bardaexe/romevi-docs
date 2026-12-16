// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { Link } from 'react-router';
import { Badge } from '@/ui/badge';
import { classNames } from '@/lib/class-names';
import { CodeBox, Prose } from '@/layout/page-parts';
import type { ClassPage, Member } from '@shared/types';
import { Examples, ParamTable, RefLink, Returns, SeeAlso, SubTitle } from './parts';

/** One member: its signature, what it does, its parameters, results, examples and links. */
export function MemberView({ member, classPage, plain = false }: { member: Member; classPage: ClassPage; plain?: boolean }) {
  const sideDiffers = member.kind !== 'page' && (classPage.sides.length > 1 || member.sides.join() !== classPage.sides.join());
  return (
    <section id={plain ? undefined : member.anchor} className={classNames('scroll-mt-24', !plain && 'border-t border-line pt-6 pb-4')}>
      {!plain && (
        <h3 className="flex flex-wrap items-center gap-2">
          <Link to={{ hash: member.anchor }} className="font-mono text-[16px] leading-[24px] font-semibold text-fg hover:text-accent-fg">
            {member.name}
          </Link>
          {sideDiffers && member.sides.map((side) => <Badge key={side} tone={side === 'server' ? 'accent' : 'neutral'}>{side === 'ingame' ? 'In a game' : side === 'server' ? 'Server' : side}</Badge>)}
          {member.asks && (
            <Badge tone="warn" title="Return false from the handler to refuse">
              Asks
            </Badge>
          )}
          {member.waits && (
            <Badge title="Call it inside a thread: a hook's handler, a command or Thread.Create">
              Waits
            </Badge>
          )}
          {member.since && <Badge>Since {member.since}</Badge>}
        </h3>
      )}
      <div className={plain ? '' : 'mt-2'}>
        <CodeBox code={member.signature} label={member.kind === 'page' ? 'JavaScript' : 'Lua'} />
      </div>
      <Prose inline html={member.summary} className="mt-3 block text-body text-fg" />
      {member.description && <Prose html={member.description} className="mt-3" />}
      {member.params.length > 0 && (
        <>
          <SubTitle>{member.kind === 'hook' ? 'Before the handler' : 'Parameters'}</SubTitle>
          <ParamTable params={member.params} kind="param" />
        </>
      )}
      {member.args.length > 0 && (
        <>
          <SubTitle>The handler gets</SubTitle>
          <ParamTable params={member.args} kind="param" />
        </>
      )}
      {member.asks && <p className="mt-3 text-secondary text-fg-3">The handler may return <code className="font-mono text-fg-2">false</code> to refuse.</p>}
      {member.returns.length > 0 && (
        <>
          <SubTitle>Returns</SubTitle>
          <Returns list={member.returns} />
        </>
      )}
      {member.reasons.length > 0 && (
        <>
          <SubTitle>Reasons with false</SubTitle>
          <div className="flex flex-wrap gap-2">
            {member.reasons.map((reason) => (
              <RefLink key={reason} id={`ref:reason/${reason}`} />
            ))}
          </div>
        </>
      )}
      <Examples list={member.examples} small />
      <SeeAlso ids={member.see} small />
    </section>
  );
}
