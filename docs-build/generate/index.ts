// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Makes the docs site's data from content/ (copied from romevi-server by
 * scripts/sync-docs.py) and pages/ (the site's own pages):
 *
 *   guide/<path>.json       a guide's HTML and headings
 *   class/<Name>.json       a class's or group's page: every member, its tables, what it inherits
 *   reference.json          every other reference entry but the natives, Markdown already HTML
 *   natives-index.json      every native in a few columns: what the list and search need
 *   natives/<Domain>.json   one domain's natives in full
 *   values-index.json       the lists of flags and fixed values natives take
 *   values/<id>.json        one of those lists, with the natives that take it
 *   search.json             guides by part, classes, members and entries, for the search box
 *
 * and, when a game catalog is synced, a group of files per kind (catalog-<kind>/: its pages,
 * its entries in shards, a names kind's key lookups; see `CatalogKindInfo`), plus the manifest
 * (the sidebar, the classes, the files' and groups' names) that goes into the bundle.
 * The reference is romevi-api.json of schema version 3: the API is classes and groups, each
 * with its functions, methods, properties and hooks.
 *
 * Each step is its own file and writes to the shared context (./context.ts), in this order:
 * guides, sidebar, reference, natives, catalog, search. The manifest also carries the aliases of
 * ids that are gone (./aliases.ts).
 */
import { join } from 'node:path';
import type { DocsManifest } from '../../shared/types.ts';
import { Files } from '../files.ts';
import { checkAliases, readAliases } from './aliases.ts';
import { generateCatalog } from './catalog.ts';
import { createContext, type Json } from './context.ts';
import { loadGuides, writeGuides } from './guides.ts';
import { referenceIds, SCHEMA_VERSION } from './kinds.ts';
import { writeNatives } from './natives.ts';
import { buildNav } from './nav.ts';
import { writeReference } from './reference.ts';
import { writeValueLists } from './value-lists.ts';

export { catalogSlug, encodeName, refUrl } from '../../shared/names.ts';
export { checkAliases, readAliases, REFERENCE_ALIASES_FILE } from './aliases.ts';
export { catalogRow, generateCatalog, readCatalogDetails } from './catalog.ts';
export { REPOSITORY_PATH } from './checks.ts';
export { frontMatter, guidePath } from './guides.ts';
export { referenceIds, SCHEMA_VERSION } from './kinds.ts';
export { plain } from './text.ts';

export const SITE = 'https://docs.romevi.net';

export interface Generated {
  manifest: Omit<DocsManifest, 'files' | 'groups'>;
  /** Data file name → its JSON. */
  files: Map<string, string>;
  /** Group name → its files (path inside the group → JSON), hashed and addressed together. */
  groups: Map<string, Map<string, string>>;
  /** Every address of the docs, for the sitemap. */
  urls: string[];
  warnings: string[];
}

const readJson = (files: Files, path: string): Json => JSON.parse(files.read(path));

function readApi(files: Files, contentDir: string): Json {
  const api: Json = readJson(files, join(contentDir, 'romevi-api.json'));
  if (api.schema_version !== SCHEMA_VERSION) throw new Error(`romevi-api.json is of schema version ${api.schema_version}; the site reads version ${SCHEMA_VERSION}`);
  return api;
}

/** The site from content/ and pages/. `files` reads them; the build shares it with `apiBundle`. */
export function generate(contentDir: string, pagesDir: string, files = new Files()): Generated {
  const api = readApi(files, contentDir);
  const navigation: Json[] = readJson(files, join(contentDir, 'nav.json'));
  const source = files.exists(join(contentDir, 'SOURCE.json')) ? readJson(files, join(contentDir, 'SOURCE.json')) : {};
  const context = createContext(api, referenceIds(api));

  const guides = loadGuides(context, files, join(contentDir, 'site'), pagesDir);
  writeGuides(context, guides);
  const { home, audiences, extra } = buildNav(context, navigation, guides);
  const { classes, referenceKinds, html } = writeReference(context);
  const domains = writeNatives(context, html);
  writeValueLists(context);
  const { catalog, groups } = generateCatalog(join(contentDir, 'catalog'), context.urls, context.search, files);
  context.urls.push('/catalog');
  context.put('search.json', context.search);
  const aliases = checkAliases(context, readAliases(files));

  return {
    manifest: {
      home,
      audiences,
      extra,
      referenceKinds,
      classes,
      natives: {
        count: api.natives.count,
        callable: api.natives.callable,
        documented: api.natives.fully_documented,
        gameBuild: api.game_build,
        rule: html.md(api.natives.fully_documented_rule, true),
        domains,
      },
      catalog,
      source: { commit: source.commit ?? null, date: source.commit_date ?? null },
      aliases,
    },
    files: context.files,
    groups,
    urls: context.urls,
    warnings: context.warnings,
  };
}
