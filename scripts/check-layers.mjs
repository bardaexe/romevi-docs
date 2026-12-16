// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Checks which part of the site may import which (npm run lint:layers). Every import of every
 * .ts and .tsx file under shared/, docs-build/ and src/ is resolved to a layer and checked
 * against RULES; the script prints each import that breaks a rule and exits 1.
 *
 *   shared/          used by the build and by the browser: imports nothing but shared/ (its tests: vitest)
 *   docs-build/      the build: shared/, itself, Node and packages; never src/
 *   src/             the browser: never docs-build/ (a test file may use docs-build/testing/)
 *   src/ui, src/lib  building blocks: shared/, lib/, packages
 *   src/data         the data files and their fetching: shared/, lib/, packages
 *   src/layout       the frame around the pages: ui, lib, data, and a feature through its index.ts
 *   src/features/X   one area of the site: shared, ui, lib, data, layout, itself, and another
 *                    feature only through that feature's index.ts
 *   src/app          puts it together: anything in src/ (with the files right in src/)
 *
 *   node scripts/check-layers.mjs
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = ['shared', 'docs-build', 'src'];
const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

/** Every .ts and .tsx file under a folder, as paths from the root with forward slashes. */
function files(directory) {
  const found = [];
  if (!existsSync(join(ROOT, directory))) return found;
  for (const entry of readdirSync(join(ROOT, directory), { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) found.push(...files(path));
    else if (/\.tsx?$/.test(entry.name)) found.push(path);
  }
  return found;
}

const IMPORT = /(?:^|[\s;])(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

/** The specifiers a file imports (static, re-exports and dynamic). */
function imports(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  return [...text.matchAll(IMPORT)].map((match) => match[1] ?? match[2]);
}

/** A specifier as a file of the repository, or `{ external }` for Node, a package or a virtual module. */
function target(from, specifier) {
  let base;
  if (specifier.startsWith('.')) base = join(dirname(from), specifier);
  else if (specifier.startsWith('@shared/')) base = `shared/${specifier.slice('@shared/'.length)}`;
  else if (specifier.startsWith('@/')) base = `src/${specifier.slice('@/'.length)}`;
  else if (specifier.startsWith('node:')) return { external: 'node' };
  else if (specifier.startsWith('virtual:')) return { external: 'virtual' };
  else return { external: 'package' };
  base = base.replace(/\\/g, '/');
  for (const extension of EXTENSIONS) {
    const path = base + extension;
    if (existsSync(join(ROOT, path)) && statSync(join(ROOT, path)).isFile()) return { file: path };
  }
  return { file: base };
}

/** The layer of a file: its first folders, as RULES names them. */
function layer(file) {
  const parts = file.split('/');
  if (parts[0] === 'shared' || parts[0] === 'docs-build') return parts[0];
  if (parts[0] !== 'src') return 'other';
  if (parts.length === 2) return 'src/app';
  if (parts[1] === 'features') return `src/features/${parts[2]}`;
  return `src/${parts[1]}`;
}

const isTest = (file) => /\.test\.tsx?$/.test(file);
const feature = (layerName) => (layerName.startsWith('src/features/') ? layerName.slice('src/features/'.length) : null);

/** Why an import breaks a rule, or null when it is allowed. */
function broken(from, specifier) {
  const to = target(from, specifier);
  const own = layer(from);
  if (own === 'shared') {
    if (isTest(from) && specifier === 'vitest') return null;
    return to.file && layer(to.file) === 'shared' ? null : 'shared/ imports nothing but shared/';
  }
  if (own === 'docs-build') {
    if (to.external === 'virtual') return 'the build makes virtual modules; it does not import them';
    return to.file && layer(to.file).startsWith('src') ? 'the build never imports the browser code (src/)' : null;
  }
  if (!own.startsWith('src')) return null;
  if (to.external) return null;
  const into = layer(to.file);
  if (into === 'docs-build') return isTest(from) && to.file.startsWith('docs-build/testing/') ? null : 'src/ never imports the build (docs-build/)';
  if (into === 'shared' || into === own) return null;
  const allowed = {
    'src/ui': ['src/lib'],
    'src/lib': [],
    'src/data': ['src/lib'],
    'src/layout': ['src/ui', 'src/lib', 'src/data'],
  };
  if (own === 'src/app') return null;
  if (own in allowed) {
    if (allowed[own].includes(into)) return null;
    if (own === 'src/layout' && feature(into) && /\/index\.tsx?$/.test(to.file)) return null;
    return `${own} may import ${['shared', ...allowed[own]].join(', ')}${own === 'src/layout' ? ' and a feature through its index.ts' : ''}`;
  }
  if (feature(own)) {
    if (['src/ui', 'src/lib', 'src/data', 'src/layout'].includes(into)) return null;
    if (feature(into)) return /\/index\.tsx?$/.test(to.file) ? null : `another feature only through its index.ts (src/features/${feature(into)}/index.ts)`;
    return `a feature may import shared, ui, lib, data, layout and other features' index.ts, not ${into}`;
  }
  return `${own} is not a part of the layout above (src/app, ui, lib, data, layout, features/<name>)`;
}

let problems = 0;
for (const file of SOURCES.flatMap(files)) {
  for (const specifier of imports(readFileSync(join(ROOT, file), 'utf8'))) {
    const why = broken(file, specifier);
    if (!why) continue;
    problems++;
    console.error(`${relative(ROOT, join(ROOT, file)).replace(/\\/g, '/')}: imports '${specifier}': ${why}`);
  }
}
if (problems) {
  console.error(`${problems} import${problems === 1 ? '' : 's'} across the layers`);
  process.exit(1);
}
console.log('every import keeps to its layer');
