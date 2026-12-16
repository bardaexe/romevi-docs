// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** `Generated` to JSON and back: its Maps as lists of pairs. */
import type { Generated } from '../generate/index.ts';

type Serialized = Omit<Generated, 'files' | 'groups'> & { files: [string, string][]; groups: [string, [string, string][]][] };

export function serializeGenerated(out: Generated): string {
  const plain: Serialized = { ...out, files: [...out.files], groups: [...out.groups].map(([name, files]) => [name, [...files]]) };
  return JSON.stringify(plain);
}

export function parseGenerated(json: string): Generated {
  const plain = JSON.parse(json) as Serialized;
  return { ...plain, files: new Map(plain.files), groups: new Map(plain.groups.map(([name, files]) => [name, new Map(files)])) };
}
