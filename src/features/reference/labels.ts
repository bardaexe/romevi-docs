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
  return manifest.referenceKinds.find((referenceKind) => referenceKind.kind === kind);
}

export const strip = (html: string) => html.replace(/<[^>]+>/g, '');

/** Where a kind missing from the order sorts: after the listed ones. */
const UNLISTED_RANK = 9;

/** Classes, then groups, then value types, each by name. */
export function classGroups(list: ClassInfo[]): [string, ClassInfo[]][] {
  const order = ['class', 'group', 'value'];
  const map = new Map<string, ClassInfo[]>();
  for (const classInfo of list) {
    if (!map.has(classInfo.kind)) map.set(classInfo.kind, []);
    map.get(classInfo.kind)!.push(classInfo);
  }
  return [...map].sort(([a], [b]) => (order.indexOf(a) + 1 || UNLISTED_RANK) - (order.indexOf(b) + 1 || UNLISTED_RANK));
}

export function article(word: string) {
  return /^[AEIOU]/.test(word) ? 'An' : 'A';
}
