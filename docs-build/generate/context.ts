// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * What every step of the generator shares: the reference as read, its ids, and the places the
 * steps write to (data files, sitemap addresses, search documents, warnings). One is made per
 * run and handed to each step in order; the order of the writes is the order of the output.
 */
import { refUrl } from '../../shared/names.ts';
import type { SearchDoc } from '../../shared/types.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- romevi-api.json is checked by its own schema */
export type Json = any;

export interface Context {
  /** romevi-api.json as read. */
  api: Json;
  /** Every id of the reference (see `referenceIds`), for links. */
  ids: Set<string>;
  /** A reference id's address on the site, or undefined when the reference has no such id. */
  resolveRef: (id: string) => string | undefined;
  /** Data file name → its JSON. */
  files: Map<string, string>;
  /** Every address of the docs, for the sitemap. */
  urls: string[];
  /** The search index, in the order it is written. */
  search: SearchDoc[];
  warnings: string[];
  warn: (message: string) => void;
  /** Writes a data file. */
  put: (name: string, value: unknown) => void;
}

export function createContext(api: Json, ids: Set<string>): Context {
  const files = new Map<string, string>();
  const warnings: string[] = [];
  return {
    api,
    ids,
    resolveRef: (id) => (ids.has(id) ? refUrl(id) : undefined),
    files,
    urls: ['/'],
    search: [],
    warnings,
    warn: (message) => warnings.push(message),
    put: (name, value) => files.set(name, JSON.stringify(value)),
  };
}
