// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * content/ and pages/ as the build reads them: each file and folder once. The generator and the
 * portal's bundle read many of the same files (the reference, the guides, the catalog); the
 * build hands both one `Files`, so the second reads the first's text from memory.
 */
import { type Dirent, readdirSync, readFileSync } from 'node:fs';

const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';

export class Files {
  readonly #texts = new Map<string, string | null>();
  readonly #dirs = new Map<string, Dirent[]>();

  /** The file's text, or null when there is no such file. */
  text(path: string): string | null {
    if (!this.#texts.has(path)) {
      let text: string | null = null;
      try {
        text = readFileSync(path, 'utf8');
      } catch (error) {
        if (!missing(error)) throw error;
      }
      this.#texts.set(path, text);
    }
    return this.#texts.get(path)!;
  }

  /** The file's text; an error when there is no such file. */
  read(path: string): string {
    const text = this.text(path);
    if (text === null) throw new Error(`ENOENT: no such file, open '${path}'`);
    return text;
  }

  exists(path: string): boolean {
    return this.text(path) !== null;
  }

  /** The folder's entries in the order the system lists them, or none when there is no such folder. */
  list(directory: string): Dirent[] {
    if (!this.#dirs.has(directory)) {
      let entries: Dirent[] = [];
      try {
        entries = readdirSync(directory, { withFileTypes: true });
      } catch (error) {
        if (!missing(error)) throw error;
      }
      this.#dirs.set(directory, entries);
    }
    return this.#dirs.get(directory)!;
  }
}
