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
import { catalogPicturesBase, catalogTextWithRenders, namesWithRenders, pictureMask, renderAddress, withRenderPictures } from './generate/catalog-pictures.ts';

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

describe('the pictures of a names kind', () => {
  // Names 0, 2 and 9 of 10: the bytes 0b00000101 and 0b00000010.
  const file = { names: 10, bits: Buffer.from([0b101, 0b10]).toString('base64') };

  it('reads which names have one, and refuses a list made for other names', () => {
    const has = namesWithRenders(file, 'objects', 10);
    expect(Array.from({ length: 11 }, (_, index) => index).filter(has)).toEqual([0, 2, 9]);
    expect(() => namesWithRenders(file, 'objects', 11)).toThrow('sync the catalog again');
  });

  it('gives a page a digit per four names, and nothing when it has none', () => {
    const has = namesWithRenders(file, 'objects', 10);
    expect(pictureMask(0, 10, has)).toBe('502');
    expect(pictureMask(3, 8, has)).toBeUndefined();
  });

  it('is on the pages only when the address is set', () => {
    const directory = mkdtempSync(join(tmpdir(), 'catalog-names-'));
    try {
      writeFileSync(join(directory, 'catalog.json'), '{}');
      writeFileSync(join(directory, 'objects.txt'), Array.from({ length: 10 }, (_, index) => `prop_${index}`).join('\n'));
      writeFileSync(join(directory, 'objects-pictures.json'), JSON.stringify(file));
      const made = (base: string | null) => {
        const { catalog, groups } = generateCatalog(directory, [], [], undefined, base);
        const info = catalog!.kinds[0]!;
        return { info, page: JSON.parse(groups.get(info.group)!.get('p/1.json')!) as CatalogPageFile };
      };
      expect(made(null).info).toMatchObject({ images: 0 });
      expect(made(null).page).not.toHaveProperty('pictures');
      expect(made(BASE).info).toMatchObject({ images: 3, pictures: `${BASE}/objects` });
      expect(made(BASE).page.pictures).toBe('502');
    } finally {
      rmSync(directory, { recursive: true });
    }
  });
});
