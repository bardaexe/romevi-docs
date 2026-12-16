// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * What the portal API reads (its MCP server and the catalog search): /content/version.json names
 * /content/api.<version>.json, which holds the synced files as they are. The key names and the
 * version file's shape are a contract with the portal (api-bundle.test.ts): change them only
 * together with the portal's reader.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const contentDir = fileURLToPath(new URL('../content', import.meta.url));
const pagesDir = fileURLToPath(new URL('../pages', import.meta.url));

function markdownFiles(dir: string, prefix = ''): [string, string][] {
  if (!existsSync(dir)) return [];
  const out: [string, string][] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.isDirectory()) out.push(...markdownFiles(join(dir, entry.name), `${prefix}${entry.name}/`));
    else if (entry.name.endsWith('.md')) out.push([`${prefix}${entry.name}`, readFileSync(join(dir, entry.name), 'utf8').replace(/\r\n/g, '\n')]);
  }
  return out;
}

const optional = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);

/**
 * What the portal API reads: the guides and the site's own pages as Markdown, and the sidebar,
 * the reference, the sync's record and the catalog as the files' text. `version` is the hash of
 * all of it; the API polls /content/version.json and fetches the file it names when it changes.
 */
export function apiBundle(content = contentDir, pages = pagesDir) {
  const body = {
    guides: markdownFiles(join(content, 'site')),
    pages: markdownFiles(pages),
    nav: optional(join(content, 'nav.json')),
    reference: optional(join(content, 'romevi-api.json')),
    source: optional(join(content, 'SOURCE.json')),
    catalog: optional(join(content, 'catalog', 'catalog.json')),
    objects: optional(join(content, 'catalog', 'objects.txt')),
    object_keys: optional(join(content, 'catalog', 'objects-keys.json')),
  };
  const json = JSON.stringify(body);
  const version = createHash('sha256').update(json).digest('hex').slice(0, 16);
  const file = `/content/api.${version}.json`;
  return { version, file, json: JSON.stringify({ version, ...body }), index: JSON.stringify({ version, file }) };
}

export type ApiBundle = ReturnType<typeof apiBundle>;
