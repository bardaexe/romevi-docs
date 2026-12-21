// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// @vitest-environment node
/*
 * Rendered pictures come from storage of their own: nothing changes until its address is set, and
 * then an entry's render becomes its picture, on the site and in what the portal API reads.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CatalogEntry, CatalogPageFile, CatalogRow } from '../shared/types.ts';
import { generateCatalog } from './generate/catalog.ts';
import { catalogPicturesBase, catalogTextWithRenders, renderAddress, withRenderPictures } from './generate/catalog-pictures.ts';

const BASE = 'https://pictures.example.net/catalog';

describe('the pictures’ address', () => {
  it('is null when unset or blank, and loses a trailing slash', () => {
    expect(catalogPicturesBase(undefined)).toBeNull();
    expect(catalogPicturesBase('  ')).toBeNull();
    expect(catalogPicturesBase(`${BASE}/`)).toBe(BASE);
  });

  it('refuses anything but a plain https address', () => {
    expect(() => catalogPicturesBase('pictures.example.net')).toThrow();
    expect(() => catalogPicturesBase('http://pictures.example.net')).toThrow();
    expect(() => catalogPicturesBase(`${BASE}?token=x`)).toThrow();
  });

  it('takes only render paths: folders and a WebP file, nothing that climbs out', () => {
    expect(renderAddress(BASE, 'clothing/65afd13e.webp')).toBe(`${BASE}/clothing/65afd13e.webp`);
    expect(renderAddress(BASE, '65afd13e.webp')).toBeNull();
    expect(renderAddress(BASE, '../clothing/65afd13e.webp')).toBeNull();
    expect(renderAddress(BASE, 'clothing/../x.webp')).toBeNull();
    expect(renderAddress(BASE, 'https://elsewhere.example/x.webp')).toBeNull();
    expect(renderAddress(BASE, 7)).toBeNull();
  });
});

describe('entries with renders', () => {
  const entries = [
    { name: 'garment_a', hash: '0x00000001', render: 'clothing/00000001.webp' },
    { name: 'garment_b', hash: '0x00000002', image: '/catalog/items/b.webp', render: 'clothing/00000002.webp' },
    { name: 'garment_c', hash: '0x00000003' },
  ] as CatalogEntry[];

  it('leave the renders out without an address, and pass no render field on', () => {
    const shown = withRenderPictures(entries, null);
    expect(shown.map((entry) => entry.image)).toEqual([undefined, '/catalog/items/b.webp', undefined]);
    expect(shown.some((entry) => 'render' in entry)).toBe(false);
  });

  it('take their render’s picture with one, keeping a picture of their own first', () => {
    expect(withRenderPictures(entries, BASE).map((entry) => entry.image)).toEqual([`${BASE}/clothing/00000001.webp`, '/catalog/items/b.webp', undefined]);
  });

  it('are the same list when none has a render', () => {
    const plain = [entries[2]!];
    expect(withRenderPictures(plain, BASE)).toBe(plain);
  });
});

describe('a catalog with renders', () => {
  const directory = mkdtempSync(join(tmpdir(), 'romevi-renders-'));
  const catalog = { game_build: 'test', clothing: [{ name: 'garment_a', hash: '0x00000001', class: 'Tops', render: 'clothing/00000001.webp' }, { name: 'garment_c', hash: '0x00000003', class: 'Tops' }] };
  writeFileSync(join(directory, 'catalog.json'), JSON.stringify(catalog));
  const rows = (base: string | null) => {
    const { catalog: info, groups } = generateCatalog(directory, [], [], undefined, base);
    return { images: info!.kinds[0]!.images, rows: (JSON.parse(groups.get('catalog-clothing')!.get('p/1.json')!) as CatalogPageFile).items as CatalogRow[] };
  };

  it('builds as before without an address', () => {
    expect(rows(null)).toEqual({ images: 0, rows: [{ name: 'garment_a', hash: '0x00000001', class: 'Tops' }, { name: 'garment_c', hash: '0x00000003', class: 'Tops' }] });
  });

  it('shows and counts the renders with one', () => {
    const built = rows(BASE);
    expect(built.images).toBe(1);
    expect(built.rows[0]).toEqual({ name: 'garment_a', hash: '0x00000001', class: 'Tops', image: `${BASE}/clothing/00000001.webp` });
  });

  it('gives the portal API the same pictures, and the file as it is without an address', () => {
    const text = JSON.stringify(catalog);
    expect(catalogTextWithRenders(text, null)).toBe(text);
    expect(catalogTextWithRenders(null, BASE)).toBeNull();
    const resolved = JSON.parse(catalogTextWithRenders(text, BASE)!);
    expect(resolved.clothing[0]).toEqual({ name: 'garment_a', hash: '0x00000001', class: 'Tops', image: `${BASE}/clothing/00000001.webp` });
    expect(resolved.game_build).toBe('test');
    rmSync(directory, { recursive: true, force: true });
  });
});
