// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The reference's kinds of entry, and every id it has. */
import type { Json } from './context.ts';

/** The reference's schema this generator reads. */
export const SCHEMA_VERSION = 2;

/** The kinds that have a list page, in the order of the reference's index and the sidebar. */
export const KINDS: { kind: string; key: string; title: string; description: string }[] = [
  {
    kind: 'class',
    key: 'classes',
    title: 'Classes and groups',
    description: 'Everything a script calls, by its home: `Player`, `Vehicle`, `Thread`, `Event`… Each page has the functions, methods, properties and hooks, with an example of each.',
  },
  { kind: 'manifest', key: 'manifest', title: 'Manifest keys', description: 'What a resource’s `manifest.lua` may say.' },
  { kind: 'command', key: 'commands', title: 'Commands', description: 'Console commands and server.cfg lines.' },
  { kind: 'setting', key: 'settings', title: 'Settings', description: 'The server’s own `set <name> <value>` settings.' },
  { kind: 'shape', key: 'shapes', title: 'Tables', description: 'Plain tables with named fields: what a hook hands over, options, answers.' },
  { kind: 'event', key: 'events', title: 'Events', description: 'The messages between the server and players’ games, and those the server hands the resources’ hooks.' },
  { kind: 'reason', key: 'reasons', title: 'Reasons', description: 'The words a method gives after `false`, when it could not do what it was asked.' },
  { kind: 'global', key: 'globals', title: 'Lua globals', description: 'Lua’s own names whose behaviour ROME VI defines.' },
  { kind: 'convar', key: 'convars', title: 'Convars', description: 'Settings the server itself uses that resources read with [`Server.GetSetting`](ref:function/Server.GetSetting).' },
  { kind: 'ace', key: 'aces', title: 'ACE objects', description: 'What the server checks permissions on.' },
  { kind: 'principal', key: 'principals', title: 'Principals', description: 'Who permissions are given to.' },
];

/** Every id of the reference: classes, their members, and every other entry, natives included. */
export function referenceIds(api: Json): Set<string> {
  const ids = new Set<string>();
  for (const apiClass of api.classes) {
    ids.add(apiClass.id);
    for (const key of ['properties', 'functions', 'methods', 'hooks']) for (const apiMember of apiClass[key]) ids.add(apiMember.id);
  }
  for (const { key } of KINDS) if (key !== 'classes') for (const entry of api[key]) ids.add(entry.id);
  for (const pageEntry of api.page) ids.add(pageEntry.id);
  for (const native of api.natives.entries) ids.add(native.id);
  return ids;
}
