// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** How the catalog's pages name things. */

import { Bomb, Boxes, Car, Cog, Crosshair, Cylinder, Film, Flag, Flame, Layers, ListOrdered, MapPin, Palette, Scissors, Shapes, Shirt, Sparkles, User, Wrench } from 'lucide-react';
import type { CatalogKindSpec } from '@shared/catalog-kinds';
import type { CatalogRow } from '@shared/types';

/** Each kind's icon on the catalog's home page and in place of a missing picture. */
export const ICONS: Record<string, typeof Car> = {
  vehicles: Car,
  weapons: Crosshair,
  weapon_specs: Shapes,
  peds: User,
  objects: Boxes,
  animations: Film,
  clothing: Shirt,
  styles: Scissors,
  blip_icons: MapPin,
  blip_styles: Layers,
  blip_modifiers: Sparkles,
  blip_colors: Palette,
  marker_types: Cylinder,
  marker_colors: Palette,
  ammo: ListOrdered,
  weapon_attachments: Wrench,
  vehicle_parts: Cog,
  particles: Flame,
  explosions: Bomb,
  ped_flags: Flag,
};

/** VC_SPORT_CLASSIC → Sport classic; group_rifle → Rifle. */
export function prettyClass(value: string | undefined) {
  if (!value) return '';
  const readable = value.replace(/^(VC_|group_)/, '').replace(/_/g, ' ').toLowerCase();
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}

/** An entry's class as its kind shows it: in words, or exactly as scripts give it. */
export function classLabel(info: CatalogKindSpec, value: string | undefined) {
  return info.classTitle ? (value ?? '') : prettyClass(value);
}

/** The number an entry goes by, which its title begins with (`14: Bzgas`); nothing for one that has none. */
export function entryNumber(row: CatalogRow): string | undefined {
  return /^(-?\d+): /.exec(row.display_name ?? '')?.[1];
}

/** An entry's name as a page shows it: its display name, else its name, else its key. */
export function entryTitle(row: CatalogRow) {
  return row.display_name || row.name || row.hash;
}

/** A `character` as the page says it: Unknown is whose it is, not a name. */
export function characterLabel(value: string) {
  return value === 'Unknown' ? 'Character unknown' : value;
}
