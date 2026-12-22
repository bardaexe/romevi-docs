// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/**
 * Rendered catalog pictures (clothing, styles and later objects) are too many and too large for
 * the repository, so they are served from storage of their own. An entry names its render by a
 * path under that storage (`render: "clothing/65afd13e.webp"`); the build turns it into the
 * entry's `image` when the storage's address is set (`CATALOG_PICTURES_URL` while the site
 * builds), and leaves renders out while it is not. A picture the repository holds
 * (`/catalog/...`) is kept first.
 */
import type { CatalogEntry } from '../../shared/types.ts';
import type { Json } from './context.ts';

/** The build-time setting: the address the rendered pictures are served from. */
export const CATALOG_PICTURES_URL_SETTING = 'CATALOG_PICTURES_URL';

/** An entry's field naming its render: a path under the pictures' address. */
export const RENDER_FIELD = 'render';

/** A render's path: folders and a WebP file name; no `..`, no address of its own. */
const RENDER_PATH = /^(?:[a-z0-9_-]+\/)+[a-z0-9_.-]+\.webp$/i;

/**
 * The pictures' address from the setting, without a trailing slash; null when it is unset or
 * blank. Anything but an https address is refused, so a mistyped setting fails the build instead
 * of publishing broken pictures.
 */
export function catalogPicturesBase(value: string | undefined = process.env[CATALOG_PICTURES_URL_SETTING]): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  let address: URL;
  try {
    address = new URL(trimmed);
  } catch {
    throw new Error(`${CATALOG_PICTURES_URL_SETTING} is not an address: ${trimmed}`);
  }
  if (address.protocol !== 'https:' || address.search || address.hash) throw new Error(`${CATALOG_PICTURES_URL_SETTING} must be a plain https address: ${trimmed}`);
  return trimmed.replace(/\/+$/, '');
}

/** The address of a render, or null when the path is not a render's. */
export function renderAddress(base: string, path: unknown): string | null {
  return typeof path === 'string' && RENDER_PATH.test(path) && !path.split('/').includes('..') ? `${base}/${path}` : null;
}

/**
 * The entries as the site shows them: with an address, an entry without a picture of its own
 * takes its render's; the render field itself is never passed on.
 */
export function withRenderPictures(entries: CatalogEntry[], base: string | null): CatalogEntry[] {
  if (!entries.some((entry) => RENDER_FIELD in entry)) return entries;
  return entries.map((entry) => {
    if (!(RENDER_FIELD in entry)) return entry;
    const { [RENDER_FIELD]: path, ...rest } = entry as CatalogEntry & { [RENDER_FIELD]?: unknown };
    const address = base ? renderAddress(base, path) : null;
    return !rest.image && address ? { ...rest, image: address } : rest;
  });
}

/** Bits in a byte, and in a hex digit of a page's mask. */
const BYTE_BITS = 8;
const DIGIT_BITS = 4;

/**
 * Which names of a names kind have a render, from its `<kind>-pictures.json`: a bit per line of
 * `<kind>.txt`, lowest bit first, in base64. A list made for other names is refused: it would show
 * the wrong names' pictures.
 */
export function namesWithRenders(file: { names: number; bits: string }, kind: string, count: number): (index: number) => boolean {
  if (file.names !== count) throw new Error(`${kind}-pictures.json is for ${file.names} names; ${kind}.txt has ${count}: sync the catalog again`);
  const bytes = Buffer.from(file.bits, 'base64');
  return (index) => (((bytes[Math.floor(index / BYTE_BITS)] ?? 0) >> (index % BYTE_BITS)) & 1) === 1;
}

/** A page's mask: a hex digit per four names, lowest bit first; undefined when none has a render. */
export function pictureMask(from: number, to: number, has: (index: number) => boolean): string | undefined {
  let mask = '';
  for (let start = from; start < to; start += DIGIT_BITS) {
    let digit = 0;
    for (let bit = 0; bit < DIGIT_BITS && start + bit < to; bit++) if (has(start + bit)) digit |= 1 << bit;
    mask += digit.toString(16);
  }
  return /[^0]/.test(mask) ? mask : undefined;
}

/**
 * catalog.json's text as the portal API reads it: unchanged without an address; with one, every
 * list's entries take their renders' pictures the same way the site does.
 */
export function catalogTextWithRenders(text: string | null, base: string | null): string | null {
  if (text === null || base === null || !text.includes(`"${RENDER_FIELD}"`)) return text;
  const data: Json = JSON.parse(text);
  for (const key of Object.keys(data)) {
    if (Array.isArray(data[key])) data[key] = withRenderPictures(data[key] as CatalogEntry[], base);
  }
  return JSON.stringify(data);
}
