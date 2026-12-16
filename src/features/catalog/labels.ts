// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** How the catalog's pages name things. */

import { Boxes, Car, Crosshair, Cylinder, Layers, MapPin, Palette, Shapes, Shirt, Sparkles, User } from 'lucide-react';
import type { CatalogRow } from '@shared/types';

/** Each kind's icon on the catalog's home page and in place of a missing picture. */
export const ICONS: Record<string, typeof Car> = {
  vehicles: Car,
  weapons: Crosshair,
  weapon_specs: Shapes,
  peds: User,
  objects: Boxes,
  clothing: Shirt,
  blip_icons: MapPin,
  blip_styles: Layers,
  blip_modifiers: Sparkles,
  blip_colors: Palette,
  marker_types: Cylinder,
  marker_colors: Palette,
};

/** VC_SPORT_CLASSIC → Sport classic; group_rifle → Rifle. */
export function prettyClass(value: string | undefined) {
  if (!value) return '';
  const s = value.replace(/^(VC_|group_)/, '').replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** An entry's name as a page shows it: its display name, else its name, else its key. */
export function entryTitle(e: CatalogRow) {
  return e.display_name || e.name || e.hash;
}

/** A `character` as the page says it: Unknown is whose it is, not a name. */
export function characterLabel(value: string) {
  return value === 'Unknown' ? 'Character unknown' : value;
}
