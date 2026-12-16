// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Runs once before all test files: generates the site from the real content/ and pages/ and
 * leaves the result in a temporary file, so each test file reads it (a fraction of a second)
 * instead of generating it again (several seconds). See `generatedContent` in ./generated.ts.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import { generate } from '../generate/index.ts';
import { serializeGenerated } from './serialize.ts';

const CONTENT_DIR = fileURLToPath(new URL('../../content', import.meta.url));
const PAGES_DIR = fileURLToPath(new URL('../../pages', import.meta.url));

export default function setup(project: TestProject) {
  const directory = mkdtempSync(join(tmpdir(), 'romevi-docs-generated-'));
  const file = join(directory, 'generated.json');
  writeFileSync(file, serializeGenerated(generate(CONTENT_DIR, PAGES_DIR)));
  project.provide('generatedFile', file);
  return () => rmSync(directory, { recursive: true, force: true });
}
