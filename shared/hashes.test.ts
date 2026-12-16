// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { describe, expect, it } from 'vitest';
import { joaat, modelKey } from './hashes';
import vectors from './hash-vectors.json';

// The same names and hashes the Python (scripts/test_romevi_hashes.py) and the portal's Rust are
// tested against: every copy of the hashes gives the same keys.
describe('the hashes agree with shared/hash-vectors.json', () => {
  it.each(vectors.vectors)('$name', ({ name, joaat: expected32, model_key: expected64 }) => {
    expect(joaat(name)).toBe(expected32);
    expect(modelKey(name)).toBe(expected64);
  });
});
