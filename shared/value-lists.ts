// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The lists of flags and fixed values natives take: their addresses, and how a value is written. */
import type { ListValue, ValueList } from './types.ts';

/** The lists the game catalog holds, with more about each value: their address there. */
const LISTS_IN_CATALOG: Record<string, string> = {
  'ped-config-flags': '/catalog/ped_flags?class=Config+flag',
  'ped-reset-flags': '/catalog/ped_flags?class=Reset+flag',
  'explosion-types': '/catalog/explosions',
};

export const isInCatalog = (id: string) => id in LISTS_IN_CATALOG;

/** The page a list stands on. */
export const valueListUrl = (id: string) => LISTS_IN_CATALOG[id] ?? `/natives/values/${id}`;

/** The first bit written in hexadecimal: from here on the decimal says nothing to a reader. */
const FIRST_HEX_BIT = 16;

/** A value as a script writes it: a flag's bit as its number, a named one as its name. */
export function scriptValue(kind: ValueList['kind'], value: ListValue): string {
  if (kind === 'names') return value.name ?? String(value.value);
  if (kind === 'values') return String(value.value);
  const flag = 1n << BigInt(value.value);
  return value.value < FIRST_HEX_BIT ? String(flag) : `0x${flag.toString(16).toUpperCase()}`;
}

/** How much of the names of a list all share, up to an underscore: `TAF_`. */
export function sharedPrefix(names: string[]): string {
  if (names.length < 2) return '';
  let prefix = names[0]!;
  for (const name of names) while (!name.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix.slice(0, prefix.lastIndexOf('_') + 1);
}

/** A name of the game's in words: `TAF_HOLD_LAST_FRAME` without its prefix → Hold last frame. */
export function nameInWords(name: string, prefix = ''): string {
  const words = name
    .slice(prefix.length)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Flags the example puts together. */
const COMBINED_FLAGS = 2;

/** A list's example, its placeholder filled with a value of the list, or with two flags joined. */
export function listExample({ kind, example, values }: Pick<ValueList, 'kind' | 'example' | 'values'>): string | null {
  const shown = values.filter((value) => value.name && value.sure === 'proven').concat(values.filter((value) => value.name && value.sure !== 'proven'));
  if (!example || !shown.length) return null;
  const flags = shown.slice(0, COMBINED_FLAGS);
  const names = (example.includes('{combined}') ? flags : shown.slice(0, 1)).map((value) => value.name).join(' and ');
  const code = example.replace('{combined}', flags.map((value) => scriptValue(kind, value)).join(' | ')).replace('{value}', scriptValue(kind, shown[0]!));
  return kind === 'names' ? code : `${code} -- ${names}`;
}
