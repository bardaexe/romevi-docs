// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Which pages search engines may show. A page listed here is written as an HTML file of its own
 * (src/app/prerender.tsx) and stands in the sitemap; every other address of the site still
 * opens, from app.html, which says "noindex". Thousands of nearly equal pages would hide the
 * guides, so a page of a long list is here only when it says more than its name:
 *
 *   natives        with an example, or fully documented and with a name of its own (not `_NAME`)
 *   the catalog    every vehicle and weapon; of the other kinds, the entries with a picture, but
 *                  no weapon spec (the list of them says it all)
 *   the reference  no reasons, ACE objects or principals; a convar's page stands for the setting
 *                  or command of the same name, and names that as its address
 */
import { nativeDomainUrl } from '../shared/native-domains.ts';
import { catalogSlug, encodeName, refUrl } from '../shared/names.ts';
import { type CatalogPageFile, type CatalogRow, NATIVE_DOCUMENTED, NATIVE_EXAMPLES, type NativesIndex, type RefEntry } from '../shared/types.ts';
import type { Generated } from './generate/index.ts';

/** The sitemap's parts: Search Console then tells for each how much is found. */
export const SITEMAP_PARTS = ['guides', 'reference', 'natives', 'catalog'] as const;
export type SitemapPart = (typeof SITEMAP_PARTS)[number];

export interface SearchPage {
  url: string;
  /** The part of the sitemap it is in; none for a page that stands for another. */
  part: SitemapPart | null;
  /** The address it stands for, when that is another one. */
  canonical?: string;
}

/** Kinds of the catalog whose every entry is worth finding. */
const WHOLE_KINDS = ['vehicles', 'weapons'];
/** Kinds of the catalog whose list says all their entries say. */
const LIST_ONLY_KINDS = ['weapon_specs'];
/** Kinds of the reference whose list says all their entries say. */
const LIST_ONLY_REFERENCE = ['reason', 'ace', 'principal'];

function nativesWorthFinding(generated: Generated) {
  const index = JSON.parse(generated.files.get('natives-index.json')!) as NativesIndex;
  const rows = new Map(index.rows.map((row) => [`/natives/${row[0]}`, row]));
  const worth = (url: string) => {
    const row = rows.get(url);
    // Another page under /natives/ (a list) is one to find.
    if (!row) return true;
    const [name, , , , flags] = row;
    return (flags & NATIVE_EXAMPLES) !== 0 || ((flags & NATIVE_DOCUMENTED) !== 0 && !name.startsWith('_'));
  };
  return { worth, domains: index.domains.map(nativeDomainUrl).sort() };
}

/** The addresses of the catalog's entries with a picture. */
function pictured(generated: Generated) {
  const found = new Set<string>();
  for (const kind of generated.manifest.catalog?.kinds ?? []) {
    if (kind.entries === 'none') continue;
    const files = generated.groups.get(kind.group)!;
    for (let page = 1; page <= kind.pages; page++) {
      for (const item of (JSON.parse(files.get(`p/${page}.json`)!) as CatalogPageFile).items as CatalogRow[]) if (item.image) found.add(`/catalog/${kind.kind}/${catalogSlug(item)}`);
    }
  }
  return found;
}

/** A convar's page → the page of the setting or command of the same name. */
function convarPages(generated: Generated) {
  const entries = JSON.parse(generated.files.get('reference.json')!) as RefEntry[];
  const byName = new Map(entries.filter((entry) => entry.kind === 'command' || entry.kind === 'setting').map((entry) => [entry.name, entry]));
  return new Map(entries.filter((entry) => entry.kind === 'convar').map((entry) => [`/reference/convar/${encodeName(entry.name)}`, byName.get(entry.name)]));
}

/** Every page written as HTML, in the order of the site's addresses. */
export function searchPages(generated: Generated): SearchPage[] {
  const natives = nativesWorthFinding(generated);
  const pictures = pictured(generated);
  const convars = convarPages(generated);
  const pages: SearchPage[] = [];
  for (const url of generated.urls) {
    const [area, kind = '', name] = url.slice(1).split('/');
    if (area === 'natives') {
      if (natives.worth(url)) pages.push({ url, part: 'natives' });
    } else if (area === 'catalog') {
      if (!name || WHOLE_KINDS.includes(kind) || (pictures.has(url) && !LIST_ONLY_KINDS.includes(kind))) pages.push({ url, part: 'catalog' });
    } else if (area === 'reference') {
      if (!name || !(LIST_ONLY_REFERENCE.includes(kind) || convars.has(url))) pages.push({ url, part: 'reference' });
      const same = convars.get(url);
      if (same) pages.push({ url, part: null, canonical: refUrl(same.id) });
    } else pages.push({ url, part: 'guides' });
  }
  return [...pages, ...natives.domains.map((url): SearchPage => ({ url, part: 'natives' }))];
}
