// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { describe, expect, it } from 'vitest';
import { listExample, nameInWords, scriptValue, sharedPrefix } from './value-lists.ts';

describe('value lists', () => {
  it('writes a flag as its number, the highest one too', () => {
    expect(scriptValue('flags', { value: 0 })).toBe('1');
    expect(scriptValue('flags', { value: 5 })).toBe('32');
    expect(scriptValue('flags', { value: 63 })).toBe('0x8000000000000000');
    expect(scriptValue('values', { value: -1 })).toBe('-1');
    expect(scriptValue('names', { value: 3, name: 'INPUT_X' })).toBe('INPUT_X');
  });

  it('puts a name in words without what all names share', () => {
    const prefix = sharedPrefix(['TAF_LOOPING', 'TAF_LAST_FRAME']);
    expect(prefix).toBe('TAF_');
    expect(nameInWords('TAF_LAST_FRAME', prefix)).toBe('Last frame');
    expect(nameInWords('CanFlyFar')).toBe('Can fly far');
    expect(sharedPrefix(['ONE'])).toBe('');
  });

  it('joins two flags in the example, the proven first', () => {
    const values = [{ value: 0, name: 'A', sure: 'concluded' as const }, { value: 1 }, { value: 2, name: 'C', sure: 'proven' as const }];
    expect(listExample({ kind: 'flags', example: 'f({combined})', values })).toBe('f(4 | 1) -- C and A');
    expect(listExample({ kind: 'values', example: 'f({value})', values })).toBe('f(2) -- C');
    expect(listExample({ kind: 'values', example: 'f({value})', values: [{ value: 1 }] })).toBeNull();
  });
});
