#!/usr/bin/env node
// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Decode the game resources the catalog's effects, explosions and ammunition are read from, for
 * catalog-effects.py:
 *
 *   node scripts/catalog-resource-bytes.mjs --game <game folder> --reader <asset reader app folder> --rows <rows.tsv> --out <folder>
 *
 * `rows.tsv` is what `catalog-effects.py rows` writes: archive, start of the inner archive (0 for
 * the archive itself), row, the row's 64-bit key and the file's name in the output folder. Each
 * resource is written there decoded (its system part alone when it has one). The files are game
 * data: they stay on this machine and out of every repository.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: options } = parseArgs({ options: { game: { type: 'string' }, reader: { type: 'string' }, rows: { type: 'string' }, out: { type: 'string' } } });
for (const name of ['game', 'reader', 'rows', 'out']) if (!options[name]) throw new Error(`--${name} is missing`);

const { GameExecutable, openArchive, streamPayload } = await import(pathToFileURL(join(options.reader, 'rpf9.mjs')).href);
const executable = new GameExecutable(join(options.game, 'game_scarlett_master.exe'));

const archives = new Map();
/** An archive of the game folder, or the one inside it that starts at `start`. */
function archiveAt(path, start) {
  const key = `${path}@${start}`;
  if (!archives.has(key)) {
    if (start === 0) archives.set(key, openArchive(executable, join(options.game, path)));
    else {
      const inside = archiveAt(path, 0).rows.find((row) => row.offset === start);
      if (!inside) throw new Error(`${path} has no archive at ${start}`);
      archives.set(key, openArchive(executable, join(options.game, path), start, inside.size));
    }
  }
  return archives.get(key);
}

mkdirSync(options.out, { recursive: true });
const wanted = readFileSync(options.rows, 'utf8').split(/\r?\n/).filter(Boolean);
for (const line of wanted) {
  const [path, start, index, key, name] = line.split('\t');
  const archive = archiveAt(path, Number(start));
  const row = archive.rows[Number(index)];
  if (row?.hash64 !== key) throw new Error(`${path} ${start} ${index} is not ${key}`);
  const parts = [];
  for await (const bytes of streamPayload(executable, archive, row)) parts.push(bytes);
  const data = Buffer.concat(parts);
  writeFileSync(join(options.out, `${name}.bin`), row.systemSize ? data.subarray(0, row.systemSize) : data);
}
console.log(`${wanted.length} resources decoded`);
