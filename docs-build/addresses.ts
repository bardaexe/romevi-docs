// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Where the generated data is served: each data file at /docs-data/<name>.<hash>.json and a
 * group's files under /docs-data/<group>.<hash>/ (one hash for the whole group, so the manifest
 * carries one address per group), each cached for good.
 */
import { createHash } from 'node:crypto';
import type { Generated } from './generate/index.ts';

export interface Built {
  generated: Generated;
  /** Address → body. */
  served: Map<string, string>;
  addresses: Record<string, string>;
  groups: Record<string, string>;
}

/** Hex digits of the content hash in a data file's address and a group's hash. */
const ADDRESS_HASH_DIGITS = 10;

/** A group's hash: of every file's path and JSON, in path order. */
export function groupHash(files: Map<string, string>) {
  const hash = createHash('sha256');
  for (const name of [...files.keys()].sort()) hash.update(name).update('\0').update(files.get(name)!).update('\0');
  return hash.digest('hex').slice(0, ADDRESS_HASH_DIGITS);
}

/** The generated data at its addresses. */
export function build(generated: Generated): Built {
  const served = new Map<string, string>();
  const addresses: Record<string, string> = {};
  for (const [name, json] of generated.files) {
    const hash = createHash('sha256').update(json).digest('hex').slice(0, ADDRESS_HASH_DIGITS);
    const address = `/docs-data/${name.replace(/\.json$/, '').replace(/\//g, '-')}.${hash}.json`;
    served.set(address, json);
    addresses[name] = address;
  }
  const groups: Record<string, string> = {};
  for (const [name, files] of generated.groups) {
    const base = `/docs-data/${name}.${groupHash(files)}`;
    for (const [path, json] of files) served.set(`${base}/${path}`, json);
    groups[name] = base;
  }
  return { generated, served, addresses, groups };
}
