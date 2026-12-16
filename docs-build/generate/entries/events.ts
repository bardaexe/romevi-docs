// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Events: between the server and players' games, and those handed to the resources' hooks. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

const EVENT_GROUPS: Record<string, string> = { resources: 'Handed to the resources’ hooks', game: 'The server tells games', internal: 'Between games and the server' };

export function eventEntries(html: ReferenceHtml, events: Json[]): RefEntry[] {
  return events.map((apiEvent) => {
    const entry = baseEntry(html, apiEvent, 'event');
    entry.sides = [apiEvent.audience];
    entry.group = EVENT_GROUPS[apiEvent.audience] ?? apiEvent.audience;
    entry.params = apiEvent.args.map(html.param);
    entry.fields = apiEvent.fields.map(html.param);
    if (apiEvent.source) entry.facts.push(['Comes from', html.md(apiEvent.source, true)]);
    const hooks = entry.see.filter((id) => id.startsWith('ref:hook/'));
    if (apiEvent.audience === 'resources' && hooks.length) entry.facts.push(['Scripts hear it with', hooks.map(html.refLink).join(', ')]);
    return entry;
  });
}
