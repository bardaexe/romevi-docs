// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The game's natives: the index, unpacked once, and lookups by name, older name or hash. */
import { useQuery } from '@tanstack/react-query';
import { nativeName } from '@shared/names';
import type { NativesIndex } from '@shared/types';
import { NATIVE_DOCUMENTED, NATIVE_EXAMPLES, NATIVE_REFUSED } from '@shared/types';
import { fetchDocFile } from './files';

/** Hex digits in a 64-bit native hash. */
const NATIVE_HASH_DIGITS = 16;

/* The natives' index, unpacked once. */

export interface NativeRow {
  name: string;
  /** The domain scripts call it in: `Native.Entity.…`. */
  domain: string;
  hash: string;
  confidence: string;
  documented: boolean;
  refused: boolean;
  examples: boolean;
  /** Older names, joined by spaces: found by search, never called. */
  aliases: string;
  /** Lower case name and aliases, for matching. */
  key: string;
}

export interface Natives {
  rows: NativeRow[];
  byName: Map<string, NativeRow>;
  byHash: Map<string, NativeRow>;
  domains: { name: string; count: number }[];
}

export function unpackNatives(index: NativesIndex): Natives {
  const rows = index.rows.map(([name, domain, hash, confidence, flags, aliases]): NativeRow => ({
    name,
    domain: index.domains[domain]!,
    hash: `0x${hash}`,
    confidence: index.confidences[confidence]!,
    documented: (flags & NATIVE_DOCUMENTED) !== 0,
    refused: (flags & NATIVE_REFUSED) !== 0,
    examples: (flags & NATIVE_EXAMPLES) !== 0,
    aliases,
    key: `${name} ${aliases}`.toLowerCase(),
  }));
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.domain, (counts.get(row.domain) ?? 0) + 1);
  return {
    rows,
    byName: new Map(rows.flatMap((row) => [[row.name.toUpperCase(), row] as const, ...row.aliases.split(' ').filter(Boolean).map((alias) => [alias.toUpperCase(), row] as const)])),
    byHash: new Map(rows.map((row) => [row.hash.toUpperCase(), row])),
    domains: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

let nativesPromise: Promise<Natives> | undefined;
export function loadNatives(): Promise<Natives> {
  nativesPromise ??= fetchDocFile<NativesIndex>('natives-index.json').then(unpackNatives);
  return nativesPromise;
}

/** The natives' index query: the hook's, and the prefetch a route starts before its page has loaded. */
export const nativesQuery = { queryKey: ['docs-natives'], queryFn: loadNatives, staleTime: Infinity, gcTime: Infinity };

export function useNatives() {
  return useQuery(nativesQuery);
}

/**
 * Finds a native by name, older name or hash (`0x…`), in any case. A call as a script writes it
 * finds it too: `Native.Entity.GET_ENTITY_HEALTH`, `player.Native.Await.Entity.GET_ENTITY_HEALTH`.
 */
export function findNative(natives: Natives, query: string): NativeRow | undefined {
  const upperQuery = nativeName(query).toUpperCase();
  if (/^0X[0-9A-F]{1,16}$/.test(upperQuery)) return natives.byHash.get(`0x${upperQuery.slice('0X'.length).padStart(NATIVE_HASH_DIGITS, '0')}`);
  return natives.byName.get(upperQuery);
}

/** How sure the native's name is, as a tone and a word. */
export function confidenceTone(confidence: string): { tone: 'ok' | 'accent' | 'neutral' | 'danger'; label: string } {
  if (['traced', 'corroborated', 'verified-high', 'verified-medium'].includes(confidence)) return { tone: 'ok', label: 'Confirmed' };
  if (['unnamed', 'verified-deny'].includes(confidence)) return { tone: 'danger', label: 'Unnamed' };
  if (['vise:proposed', 'guide-order-conflict'].includes(confidence)) return { tone: 'neutral', label: 'Proposed' };
  return { tone: 'accent', label: 'Likely' };
}
