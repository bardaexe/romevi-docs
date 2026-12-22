// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * What the portal API reads (its MCP server and the catalog search): /content/version.json names
 * /content/api.<version>.json, which holds the synced files as they are. The key names and the
 * version file's shape are a contract with the portal (api-bundle.test.ts): change them only
 * together with the portal's reader.
 */
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Files } from './files.ts';
import { REFERENCE_ALIASES_FILE } from './generate/aliases.ts';
import { catalogPicturesBase, catalogTextWithRenders } from './generate/catalog-pictures.ts';

const contentDir = fileURLToPath(new URL('../content', import.meta.url));
const pagesDir = fileURLToPath(new URL('../pages', import.meta.url));

function markdownFiles(files: Files, directory: string, prefix = ''): [string, string][] {
  const result: [string, string][] = [];
  for (const entry of [...files.list(directory)].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.isDirectory()) result.push(...markdownFiles(files, join(directory, entry.name), `${prefix}${entry.name}/`));
    else if (entry.name.endsWith('.md')) result.push([`${prefix}${entry.name}`, files.read(join(directory, entry.name)).replace(/\r\n/g, '\n')]);
  }
  return result;
}

/** A JSON file's text without its indentation: megabytes of spaces in the catalog and the reference. */
const compact = (text: string | null) => (text === null ? null : JSON.stringify(JSON.parse(text)));

/** Hex digits of the content hash that is the bundle's version and part of its address. */
const VERSION_DIGITS = 16;

/**
 * What the portal API reads: the guides and the site's own pages as Markdown, and the sidebar,
 * the reference, the sync's record, the catalog and the reference's aliases (old id → new id,
 * shared/reference-aliases.json) as the files' text without indentation (the catalog's renders resolved to pictures
 * when their address is set, catalog-pictures.ts). `version` is the hash of
 * all of it; the API polls /content/version.json and fetches the file it names when it changes.
 * `files` reads them; the build hands it the one `generate` read with.
 */
export function apiBundle(content = contentDir, pages = pagesDir, files = new Files(), aliasesFile = REFERENCE_ALIASES_FILE, picturesBase = catalogPicturesBase()) {
  const optional = (path: string) => files.text(path);
  const body = {
    guides: markdownFiles(files, join(content, 'site')),
    pages: markdownFiles(files, pages),
    nav: compact(optional(join(content, 'nav.json'))),
    reference: compact(optional(join(content, 'romevi-api.json'))),
    source: compact(optional(join(content, 'SOURCE.json'))),
    // Rendered pictures take the site's address for them, as the site's own pages do.
    catalog: compact(catalogTextWithRenders(optional(join(content, 'catalog', 'catalog.json')), picturesBase)),
    objects: optional(join(content, 'catalog', 'objects.txt')),
    object_keys: optional(join(content, 'catalog', 'objects-keys.json')),
    animations: optional(join(content, 'catalog', 'animations.txt')),
    aliases: compact(optional(aliasesFile)),
  };
  const json = JSON.stringify(body);
  const version = createHash('sha256').update(json).digest('hex').slice(0, VERSION_DIGITS);
  const file = `/content/api.${version}.json`;
  return { version, file, json: JSON.stringify({ version, ...body }), index: JSON.stringify({ version, file }) };
}

export type ApiBundle = ReturnType<typeof apiBundle>;
