// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// @vitest-environment node
/*
 * The golden test: what the generator makes from the real content/ and pages/ must stay the
 * same, byte for byte, unless the content changes. It pins a SHA-256 of every data file, of each
 * catalog group (its files' paths and JSON, in path order), of the manifest and the sitemap's
 * addresses, and the version of the bundle the portal API reads.
 *
 * After a sync of new content (scripts/sync-docs.py) the fixture is out of date on purpose:
 * check the difference, then write the new one with
 *
 *     npx vitest run docs-build/golden.test.ts -u
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Generated } from './generate/index.ts';
import { apiBundle } from './api-bundle.ts';
import { generatedContent } from './testing/generated.ts';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

/** Every output of `generate()`, as hashes. */
export function fingerprint(generated: Generated, apiVersion: string) {
  const sorted = <T,>(entries: [string, T][]) => Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return {
    apiVersion,
    manifest: sha256(JSON.stringify(generated.manifest)),
    urls: { count: generated.urls.length, sha256: sha256(generated.urls.join('\n')) },
    warnings: generated.warnings,
    files: sorted([...generated.files].map(([name, json]): [string, string] => [name, sha256(json)])),
    groups: sorted(
      [...generated.groups].map(([name, files]): [string, { files: number; sha256: string }] => {
        const hash = createHash('sha256');
        for (const path of [...files.keys()].sort()) hash.update(path).update('\0').update(files.get(path)!).update('\0');
        return [name, { files: files.size, sha256: hash.digest('hex') }];
      }),
    ),
  };
}

/** It hashes the whole site: on a busy PC that takes longer than vitest's usual 5 s. */
const TIME_LIMIT_MS = 60_000;

describe('the generated site', () => {
  it('is what it was', async () => {
    const print = fingerprint(generatedContent(), apiBundle().version);
    await expect(`${JSON.stringify(print, null, 2)}\n`).toMatchFileSnapshot('./__golden__/generated.json');
  }, TIME_LIMIT_MS);
});
