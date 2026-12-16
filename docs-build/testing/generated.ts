// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The generated site for tests: made once per test run by ./global-setup.ts, read here. */
import { readFileSync } from 'node:fs';
import { inject } from 'vitest';
import type { Generated } from '../generate/index.ts';
import { parseGenerated } from './serialize.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    /** The file ./global-setup.ts wrote the generated site to. */
    generatedFile: string;
  }
}

let cached: Generated | undefined;

/** `generate()` of the real content/ and pages/, as the build makes it. One copy per test file. */
export function generatedContent(): Generated {
  cached ??= parseGenerated(readFileSync(inject('generatedFile'), 'utf8'));
  return cached;
}
