// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { apiBundle } from './api-bundle.ts';
import { Files } from './files.ts';

const dirs: string[] = [];
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'romevi-files-'));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('Files', () => {
  it('reads each file and folder once', () => {
    const dir = temp();
    writeFileSync(join(dir, 'a.md'), 'first');
    const files = new Files();
    expect(files.read(join(dir, 'a.md'))).toBe('first');
    expect(files.list(dir).map((e) => e.name)).toEqual(['a.md']);
    writeFileSync(join(dir, 'a.md'), 'second');
    writeFileSync(join(dir, 'b.md'), 'new');
    expect(files.read(join(dir, 'a.md'))).toBe('first');
    expect(files.list(dir).map((e) => e.name)).toEqual(['a.md']);
    expect(new Files().read(join(dir, 'a.md'))).toBe('second');
  });

  it('answers null, false and no entries for what is not there; read throws', () => {
    const files = new Files();
    const dir = temp();
    expect(files.text(join(dir, 'none.json'))).toBeNull();
    expect(files.exists(join(dir, 'none.json'))).toBe(false);
    expect(files.list(join(dir, 'none'))).toEqual([]);
    expect(() => files.read(join(dir, 'none.json'))).toThrow(/ENOENT/);
  });

  it('gives the portal bundle the same bytes shared as read anew', () => {
    const dir = temp();
    const content = join(dir, 'content');
    mkdirSync(join(content, 'site', 'owners'), { recursive: true });
    mkdirSync(join(dir, 'pages'));
    writeFileSync(join(content, 'site', 'owners', 'install.md'), '# Install\r\n');
    writeFileSync(join(content, 'nav.json'), '[]');
    const shared = new Files();
    shared.read(join(content, 'site', 'owners', 'install.md'));
    expect(apiBundle(content, join(dir, 'pages'), shared).json).toBe(apiBundle(content, join(dir, 'pages')).json);
  });
});
