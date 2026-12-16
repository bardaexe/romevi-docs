// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Search across the guides, the reference, the natives and the catalog, in the browser: the
 * build makes search.json (guides by part, classes and their members, the other reference
 * entries, catalog entries), and the natives come from their own index. Ranking: the whole
 * query as the title, then as a member's own name, then as the title's start, then inside it,
 * then every word somewhere (title words count most). A dot and a colon are the same to search,
 * so `Player.GetHealth` finds `Player:GetHealth`.
 */
import { CATALOG_KIND_SPECS } from '@shared/catalog-kinds';
import type { SearchDoc } from '@shared/types';
import type { NativeRow } from '@/data/natives';
import { nativeName } from '@shared/names';

export interface SearchResult {
  title: string;
  url: string;
  kind: string;
  detail: string;
  score: number;
}

/** Splits on spaces; `_`, `.`, `:` stay part of a word, so `GET_ENTITY` and `Player:GetHealth` match. */
export function words(query: string) {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/** Catalog entries are many and alike: they rank below the docs unless they match exactly. */
const CATALOG = new Set(CATALOG_KIND_SPECS.map((spec) => spec.singular));

/** Added to every match's score by its kind: guides and classes before tables, natives and catalog entries. */
const KIND_WEIGHT: Record<string, number> = {
  guide: 40,
  section: 12,
  class: 34,
  function: 30,
  method: 30,
  hook: 30,
  property: 28,
  page: 22,
  global: 22,
  command: 26,
  setting: 24,
  manifest: 20,
  shape: 18,
  event: 14,
  convar: 14,
  reason: 12,
  ace: 10,
  principal: 10,
  native: 8,
  vehicle: 6,
  weapon: 6,
  'weapon spec': 4,
  ped: 4,
};

/** A title that is the query. Natives score the same for their name or hash. */
const EXACT_SCORE = 1000;
/** A member's own name (without its class) that is the query. */
const EXACT_NAME_SCORE = 900;
/** A title that starts with the query, less its length up to TITLE_LENGTH_CAP. */
const TITLE_PREFIX_SCORE = 700;
/** A title that holds the query, less its length up to TITLE_LENGTH_CAP. */
const TITLE_CONTAINS_SCORE = 500;
/** The most a long title takes off a prefix or contains match: those always beat word matches. */
const TITLE_LENGTH_CAP = 200;
/** Each query word found in the title. */
const WORD_IN_TITLE_SCORE = 60;
/** Each query word found in the summary. */
const WORD_IN_SUMMARY_SCORE = 20;
/** Each query word found in the text excerpt. */
const WORD_IN_EXCERPT_SCORE = 8;
/** What a catalog entry keeps of a score short of an exact match. */
const CATALOG_SCORE_FACTOR = 0.55;
/** A native whose name starts with the query, less the name's length. */
const NATIVE_PREFIX_SCORE = 650;
/** A native whose search key holds the query, less the name's length. */
const NATIVE_CONTAINS_SCORE = 450;
/** Each query word a native's name holds, when every word is in it. */
const NATIVE_WORD_SCORE = 40;
/** How many characters of a native's name take one point off a word match. */
const NATIVE_NAME_LENGTH_DIVISOR = 10;
/** Added for a native with documentation. */
const NATIVE_DOCUMENTED_BONUS = 6;
/** Taken off a native that cannot be called (unnamed, or it crashes the game). */
const NATIVE_REFUSED_PENALTY = 20;
/** Results returned when the caller sets no limit. */
const DEFAULT_RESULT_LIMIT = 50;
/** Hex digits in a 64-bit native hash. */
const NATIVE_HASH_DIGITS = 16;

/** A colon written as a dot: members are found either way. */
const same = (text: string) => text.toLowerCase().replace(/:/g, '.');

function scoreText(query: string, tokens: string[], doc: SearchDoc): number {
  const title = same(doc.t);
  if (title === query) return EXACT_SCORE;
  if (doc.n && doc.n.toLowerCase() === query) return EXACT_NAME_SCORE;
  if (title.startsWith(query)) return TITLE_PREFIX_SCORE - Math.min(title.length, TITLE_LENGTH_CAP);
  if (title.includes(query)) return TITLE_CONTAINS_SCORE - Math.min(title.length, TITLE_LENGTH_CAP);
  let score = 0;
  const summary = doc.s.toLowerCase();
  const excerpt = doc.x.toLowerCase();
  for (const token of tokens) {
    if (title.includes(token)) score += WORD_IN_TITLE_SCORE;
    else if (summary.includes(token)) score += WORD_IN_SUMMARY_SCORE;
    else if (excerpt.includes(token)) score += WORD_IN_EXCERPT_SCORE;
    else return 0;
  }
  return score;
}

export interface SearchOptions {
  audience?: string;
  limit?: number;
}

export function search(query: string, docs: SearchDoc[], natives: NativeRow[] | undefined, options: SearchOptions = {}): SearchResult[] {
  const normalizedQuery = same(query.trim());
  if (!normalizedQuery) return [];
  const tokens = words(normalizedQuery);
  const results: SearchResult[] = [];
  for (const doc of docs) {
    if (options.audience && doc.a && doc.a !== 'all' && doc.a !== options.audience) continue;
    let score = scoreText(normalizedQuery, tokens, doc);
    if (CATALOG.has(doc.k) && score < EXACT_SCORE) score *= CATALOG_SCORE_FACTOR;
    if (score > 0) results.push({ title: doc.t, url: doc.u, kind: doc.k, detail: doc.s, score: score + (KIND_WEIGHT[doc.k] ?? 0) });
  }
  if (natives) {
    const hash = /^0x[0-9a-f]{1,16}$/.test(normalizedQuery) ? `0x${normalizedQuery.slice('0x'.length).padStart(NATIVE_HASH_DIGITS, '0')}` : null;
    // A call as a script writes it (`Native.Entity.GET_ENTITY_HEALTH`) searches by its name.
    const nativeQuery = nativeName(normalizedQuery).toLowerCase();
    const nativeTokens = words(nativeQuery);
    // "entity health" finds GET_ENTITY_HEALTH: underscores count as spaces between words.
    const loose = nativeTokens.map((token) => token.replace(/_/g, ''));
    for (const native of natives) {
      let score = 0;
      if (!nativeQuery) break;
      if (hash) score = native.hash.toLowerCase() === hash ? EXACT_SCORE : 0;
      else {
        const name = native.name.toLowerCase();
        if (name === nativeQuery) score = EXACT_SCORE;
        else if (name.startsWith(nativeQuery)) score = NATIVE_PREFIX_SCORE - name.length;
        else if (native.key.includes(nativeQuery)) score = NATIVE_CONTAINS_SCORE - name.length;
        else if (loose.every((token) => native.key.includes(token) || name.replace(/_/g, '').includes(token))) score = NATIVE_WORD_SCORE * nativeTokens.length - name.length / NATIVE_NAME_LENGTH_DIVISOR;
      }
      if (score > 0) {
        results.push({
          title: native.name,
          url: `/natives/${native.name}`,
          kind: 'native',
          detail: `Native.${native.domain} · ${native.hash}`,
          score: score + KIND_WEIGHT.native! + (native.documented ? NATIVE_DOCUMENTED_BONUS : 0) - (native.refused ? NATIVE_REFUSED_PENALTY : 0),
        });
      }
    }
  }
  results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return results.slice(0, options.limit ?? DEFAULT_RESULT_LIMIT);
}
