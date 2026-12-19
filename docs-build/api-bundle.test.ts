// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// @vitest-environment node
/*
 * The contract with the portal API, which reads /content/version.json and the file it names
 * (the portal's docs content loader). Its key names and shapes change only together with the
 * portal's reader, and the portal must be deployed first (it accepts both).
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { apiBundle } from './api-bundle.ts';

describe('the bundle the portal API reads', () => {
  it('has the keys the portal reads, and a version file naming it', () => {
    const bundle = apiBundle();
    expect(bundle.version).toMatch(/^[0-9a-f]{16}$/);
    expect(bundle.file).toBe(`/content/api.${bundle.version}.json`);
    expect(JSON.parse(bundle.index)).toEqual({ version: bundle.version, file: bundle.file });
    const body = JSON.parse(bundle.json);
    expect(Object.keys(body)).toEqual(['version', 'guides', 'pages', 'nav', 'reference', 'source', 'catalog', 'objects', 'object_keys', 'animations', 'aliases']);
    expect(body.version).toBe(bundle.version);
    for (const [path, text] of [...body.guides, ...body.pages]) {
      expect(path).toMatch(/\.md$/);
      expect(typeof text).toBe('string');
    }
    for (const key of ['nav', 'reference', 'source', 'catalog', 'objects', 'object_keys', 'animations', 'aliases']) expect(['string', 'object']).toContain(typeof body[key]);
    // The aliases are the file's text: an old reference id → the id that took its place.
    expect(JSON.parse(body.aliases).aliases['ref:command/hostname']).toBe('ref:command/sv_hostname');
  });

  it('gives null for a file that is not synced, and a new version when a file changes', () => {
    const directory = mkdtempSync(join(tmpdir(), 'romevi-bundle-'));
    const content = join(directory, 'content');
    const pages = join(directory, 'pages');
    mkdirSync(join(content, 'site'), { recursive: true });
    mkdirSync(pages);
    writeFileSync(join(content, 'site', 'index.md'), '# Home\r\n');
    writeFileSync(join(content, 'nav.json'), '[]');
    const noAliases = join(directory, 'aliases.json');
    const first = apiBundle(content, pages, undefined, noAliases);
    const body = JSON.parse(first.json);
    expect(body.guides).toEqual([['index.md', '# Home\n']]);
    expect(body.pages).toEqual([]);
    expect(body.nav).toBe('[]');
    expect([body.reference, body.source, body.catalog, body.objects, body.object_keys, body.animations, body.aliases]).toEqual([null, null, null, null, null, null, null]);
    writeFileSync(join(content, 'nav.json'), '[{}]');
    expect(apiBundle(content, pages, undefined, noAliases).version).not.toBe(first.version);
    rmSync(directory, { recursive: true, force: true });
  });
});
