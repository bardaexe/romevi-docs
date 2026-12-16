// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { apiBundle } from './api-bundle.ts';
import { Files } from './files.ts';

const directories: string[] = [];
const temp = () => {
  const directory = mkdtempSync(join(tmpdir(), 'romevi-files-'));
  directories.push(directory);
  return directory;
};
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe('Files', () => {
  it('reads each file and folder once', () => {
    const directory = temp();
    writeFileSync(join(directory, 'a.md'), 'first');
    const files = new Files();
    expect(files.read(join(directory, 'a.md'))).toBe('first');
    expect(files.list(directory).map((entry) => entry.name)).toEqual(['a.md']);
    writeFileSync(join(directory, 'a.md'), 'second');
    writeFileSync(join(directory, 'b.md'), 'new');
    expect(files.read(join(directory, 'a.md'))).toBe('first');
    expect(files.list(directory).map((entry) => entry.name)).toEqual(['a.md']);
    expect(new Files().read(join(directory, 'a.md'))).toBe('second');
  });

  it('answers null, false and no entries for what is not there; read throws', () => {
    const files = new Files();
    const directory = temp();
    expect(files.text(join(directory, 'none.json'))).toBeNull();
    expect(files.exists(join(directory, 'none.json'))).toBe(false);
    expect(files.list(join(directory, 'none'))).toEqual([]);
    expect(() => files.read(join(directory, 'none.json'))).toThrow(/ENOENT/);
  });

  it('gives the portal bundle the same bytes shared as read anew', () => {
    const directory = temp();
    const content = join(directory, 'content');
    mkdirSync(join(content, 'site', 'owners'), { recursive: true });
    mkdirSync(join(directory, 'pages'));
    writeFileSync(join(content, 'site', 'owners', 'install.md'), '# Install\r\n');
    writeFileSync(join(content, 'nav.json'), '[]');
    const shared = new Files();
    shared.read(join(content, 'site', 'owners', 'install.md'));
    expect(apiBundle(content, join(directory, 'pages'), shared).json).toBe(apiBundle(content, join(directory, 'pages')).json);
  });
});
