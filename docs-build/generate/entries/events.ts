// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Events: between the server and players' games, and those handed to the resources' hooks. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

const EVENT_GROUPS: Record<string, string> = { resources: 'Handed to the resources’ hooks', game: 'The server tells games', internal: 'Between games and the server' };

export function eventEntries(html: ReferenceHtml, events: Json[]): RefEntry[] {
  return events.map((e) => {
    const r = baseEntry(html, e, 'event');
    r.sides = [e.audience];
    r.group = EVENT_GROUPS[e.audience] ?? e.audience;
    r.params = e.args.map(html.param);
    r.fields = e.fields.map(html.param);
    if (e.source) r.facts.push(['Comes from', html.md(e.source, true)]);
    const hooks = r.see.filter((id) => id.startsWith('ref:hook/'));
    if (e.audience === 'resources' && hooks.length) r.facts.push(['Scripts hear it with', hooks.map(html.refLink).join(', ')]);
    return r;
  });
}
