// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Words and groupings the reference's pages share. */

import { manifest } from '@/data/files';
import type { ClassInfo } from '@shared/types';

export const SIDE_LABEL: Record<string, string> = {
  server: 'Server scripts',
  ingame: 'In-game functions',
  'server.cfg': 'server.cfg',
  console: 'Console',
  resource: 'Resources',
  player: 'Players',
  resources: 'Handed to hooks',
  game: 'Sent to games',
  internal: 'Internal',
};

export const CLASS_KIND: Record<string, { one: string; many: string; tone: 'accent' | 'neutral' | 'ok' }> = {
  class: { one: 'Class', many: 'Classes', tone: 'accent' },
  group: { one: 'Group', many: 'Groups', tone: 'neutral' },
  value: { one: 'Value type', many: 'Value types', tone: 'ok' },
};

export function kindInfo(kind: string) {
  return manifest.referenceKinds.find((r) => r.kind === kind);
}

export const strip = (html: string) => html.replace(/<[^>]+>/g, '');

/** Classes, then groups, then value types, each by name. */
export function classGroups(list: ClassInfo[]): [string, ClassInfo[]][] {
  const order = ['class', 'group', 'value'];
  const map = new Map<string, ClassInfo[]>();
  for (const c of list) {
    if (!map.has(c.kind)) map.set(c.kind, []);
    map.get(c.kind)!.push(c);
  }
  return [...map].sort(([a], [b]) => (order.indexOf(a) + 1 || 9) - (order.indexOf(b) + 1 || 9));
}

export function article(word: string) {
  return /^[AEIOU]/.test(word) ? 'An' : 'A';
}
