// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The game catalog's kinds, shared by the build (docs-build/) and the pages.
 *
 * A kind is a list in catalog.json (`vehicles`, `peds`…) or a names file next to it
 * (`objects.txt`). Its entry here says how it is shown; a list with no entry here is shown
 * with `DEFAULTS`, so a new kind needs only its data, and an entry here only to change how it
 * looks. A kind listed here but absent from the data is left out of the site.
 */

import { EFFECT_KIND_SPECS } from './catalog-kinds-effects.ts';

/** Which hash note a kind's pages carry. */
export type CatalogHashNote =
  /** The 64-bit model key (and the 32-bit JOAAT beside it): vehicles, peds, objects. */
  | 'model'
  /** The 32-bit JOAAT weapon natives take. */
  | 'weapon'
  /** The 32-bit JOAAT, nothing more said. */
  | 'hash'
  /** A number: the value natives take; the hash is of its name alone. */
  | 'number';

/** What the entry page's "Use it" box shows. */
export type CatalogUse =
  /** `<Class>.Create('<name>', …)` in a command. */
  | { kind: 'create'; class: string }
  /** `player:GiveWeapon('<name>')`. */
  | { kind: 'give-weapon' }
  /** `Hash.Of('<name>')`. */
  | { kind: 'hash'; note?: string }
  /**
   * Lua with `{key}` for the entry (its name quoted, or its hash for one known by its key only),
   * `{hash}`, `{number}`, `{class}`, and `{fits}` for something it fits. `looped`: what a looped
   * particle effect has instead. `needsFits`: an entry that fits nothing has no example.
   */
  | { kind: 'code'; code: string; note: string; looped?: { code: string; note: string }; needsFits?: boolean };

/** The headings the catalog's home page groups its kinds under, in this order. */
export const CATALOG_SECTIONS = [
  { id: 'game', title: 'Vehicles, weapons, peds and objects', lead: '' },
  { id: 'effects', title: 'Effects, explosions and flags', lead: 'Particle effects by name, and explosion types and ped flags by number. Every other list of flags is with the natives that take it.' },
  { id: 'blips', title: 'Blips', lead: 'The icons, styles, modifiers and colours of the game’s map and radar blips.' },
  { id: 'markers', title: 'Markers', lead: 'The shapes and colours of the game’s markers in the world.' },
] as const;

export type CatalogSection = (typeof CATALOG_SECTIONS)[number]['id'];

export interface CatalogKindSpec {
  /** Its list's key in catalog.json, and its address: `/catalog/<kind>`. */
  kind: string;
  /** Plural, as a heading: Weapon specs. */
  title: string;
  /** One of them, in words: weapon spec. */
  singular: string;
  /**
   * `cards`: a grid of pictures; `names`: rows of names (objects: their names alone; a kind of
   * full entries, such as clothing, links each row to its entry's page).
   */
  rows: 'cards' | 'names';
  /** Entries per page: 60 cards (2, 3 and 4 columns), 100 names. */
  pageSize: number;
  note: CatalogHashNote;
  use: CatalogUse | null;
  /**
   * `glyph`: small icons with alpha, shown on a dark tile and not smoothed; `swatch`: a colour,
   * the entry's `swatch` (RGBA hex) filling its tile.
   */
  picture: 'photo' | 'glyph' | 'swatch';
  /** Its entries are in the docs-wide search (Ctrl K) and the sitemap. */
  search: boolean;
  /** The home page's heading it is listed under. */
  section: CatalogSection;
  /** The natives that take its hash, named in its hash note. */
  takes?: string[];
  /** What it is, a few sentences under the title of its page. */
  about?: string;
  /** What its entries' class is, where a script gives the class too: it is then shown exactly as it is written. */
  classTitle?: string;
  /** The reference entries that take it, by id, linked under its example. */
  api?: string[];
  /** The search field's hint, where the one for its rows does not fit. */
  placeholder?: string;
}

/** Entries a page of a kind shown as picture cards. */
export const CATALOG_CARDS_PAGE = 60;
/** Entries a page of a kind shown as name rows. */
export const CATALOG_NAMES_PAGE = 100;

const DEFAULTS: Omit<CatalogKindSpec, 'kind' | 'title' | 'singular'> = {
  rows: 'cards',
  pageSize: CATALOG_CARDS_PAGE,
  note: 'hash',
  use: { kind: 'hash' },
  picture: 'photo',
  search: false,
  section: 'game',
};

/** A blip made in a player's game by an in-game function, for the blip kinds' examples. */
const blipAt = (body: string) => `local show = InGameFunction(function(x, y, z)
${body}
end)

Command.Register('blip', function(player)
    if not player then return end
    local at = player:GetPosition()
    show:Run(player, at.x, at.y, at.z)
end)`;

/** In the order of the catalog's home page. */
export const CATALOG_KIND_SPECS: CatalogKindSpec[] = [
  { ...DEFAULTS, kind: 'vehicles', title: 'Vehicles', singular: 'vehicle', note: 'model', use: { kind: 'create', class: 'Vehicle' }, search: true },
  { ...DEFAULTS, kind: 'weapons', title: 'Weapons', singular: 'weapon', note: 'weapon', use: { kind: 'hash', note: 'Weapon natives take this hash, or the name.' }, search: true },
  { ...DEFAULTS, kind: 'weapon_specs', title: 'Weapon specs', singular: 'weapon spec', note: 'weapon', use: { kind: 'give-weapon' }, search: true },
  { ...DEFAULTS, kind: 'peds', title: 'Peds', singular: 'ped', note: 'model', use: { kind: 'create', class: 'Ped' }, search: true },
  { ...DEFAULTS, kind: 'clothing', title: 'Clothing', singular: 'garment', rows: 'names', pageSize: CATALOG_NAMES_PAGE },
  {
    ...DEFAULTS,
    kind: 'styles',
    title: 'Hair, make-up and tattoos',
    singular: 'style',
    rows: 'names',
    pageSize: CATALOG_NAMES_PAGE,
    placeholder: 'A category (hair, makeuplipstick, tattoochestlt…) or a key (0x…)',
    about:
      'Every hairstyle, hair colour, beard, moustache, eyebrow, make-up and tattoo the game has: items, each in a category, worn as pieces of a skin like a shirt. A tattoo’s category is its body zone; nine tattoo categories have no known word and are shown by their hash. The list’s filter is the kind of style. Styles the game holds only while a street person who wears them is loaded are listed too, with the peds whose wardrobes hold them. A style whose name is not known has a title that describes it, and its page says so.',
    use: {
      kind: 'code',
      code: "Command.Register('style', function(player)\n    if not player then return end\n    local skin = player:GetSkin()\n    if not skin then return end\n    local pieces = { table.unpack(skin.pieces or {}) }\n    pieces[#pieces + 1] = {key}\n    player:SetSkin({ model = skin.model, pieces = pieces })\nend)",
      note: 'Adds this style to the skin the player has: the server keeps the new skin for their account and every game shows it. Taking it off is a new skin without it.',
    },
  },
  { ...DEFAULTS, kind: 'objects', title: 'Objects', singular: 'object', rows: 'names', pageSize: CATALOG_NAMES_PAGE, note: 'model', use: { kind: 'create', class: 'Object' } },
  {
    ...DEFAULTS,
    kind: 'animations',
    title: 'Animations',
    singular: 'clip dictionary',
    rows: 'names',
    pageSize: CATALOG_NAMES_PAGE,
    use: null,
    placeholder: 'Part of a dictionary’s or a clip’s name (wave, sit@ground…), or a hash (0x…)',
    about:
      'The game’s clip dictionaries and the clips each holds. player:PlayAnimation and ped:PlayAnimation take a dictionary’s name and one of its clips’ names; the copy button beside a clip gives the line that plays it. Search by a part of a dictionary’s or a clip’s name. A dictionary the game’s own scripts name is marked; the others the game plays by itself, or not at all.',
  },
  {
    ...DEFAULTS,
    kind: 'blip_icons',
    title: 'Blip icons',
    singular: 'blip icon',
    picture: 'glyph',
    section: 'blips',
    takes: ['SET_BLIP_SPRITE'],
    about: 'The pictures a blip shows on the map and the radar (its sprite), each the game’s own texture. A blip gets one from its style, and SET_BLIP_SPRITE puts another on top. Icons known by their key only are in the game’s icon table with no name; a few textures are not in the table at all, and their pages say so.',
    use: {
      kind: 'code',
      code: blipAt("    local blip = Native.Map.BLIP_ADD_FOR_COORDS('default', Vector3(x, y, z))\n    Native.Hud.SET_BLIP_SPRITE(blip, {key}, true)"),
      note: 'Puts a blip with this icon at the player, on their map only: the plain style `default`, then the icon (true: the blip also takes its name from the icon’s label). The blip stays on that player’s map until a script removes it.',
    },
  },
  {
    ...DEFAULTS,
    kind: 'blip_styles',
    title: 'Blip styles',
    singular: 'blip style',
    picture: 'glyph',
    section: 'blips',
    takes: ['BLIP_ADD_FOR_COORDS', 'BLIP_ADD_FOR_ENTITY', 'BLIP_ADD_FOR_RADIUS', '_BLIP_ADD_FOR_STYLE', '_BLIP_SET_STYLE'],
    about: 'What a blip is made with: its icon, its colour and how it behaves. A style built on another (its parent) takes from it what it does not set itself; the page says where each part comes from. The game keeps styles and modifiers in one table, so a key with no known name may be either.',
    use: {
      kind: 'code',
      code: blipAt('    Native.Map.BLIP_ADD_FOR_COORDS({key}, Vector3(x, y, z))'),
      note: 'Puts a blip of this style at the player, on their map only. The blip stays on that player’s map until a script removes it.',
    },
  },
  {
    ...DEFAULTS,
    kind: 'blip_modifiers',
    title: 'Blip modifiers',
    singular: 'blip modifier',
    picture: 'glyph',
    section: 'blips',
    takes: ['BLIP_ADD_MODIFIER', 'BLIP_REMOVE_MODIFIER'],
    about: 'What changes a blip that exists: hide it, flash it, pulse it, half its alpha, fade it out, add an overlay or a colour. BLIP_ADD_MODIFIER puts one on and BLIP_REMOVE_MODIFIER takes it off, as the game’s own scripts do. Each page shows the colour and overlay a modifier carries; what the others do is known from their names.',
    use: {
      kind: 'code',
      code: blipAt("    local blip = Native.Map.BLIP_ADD_FOR_COORDS('default', Vector3(x, y, z))\n    Native.Map.BLIP_ADD_MODIFIER(blip, {key})"),
      note: 'Puts a blip at the player, on their map only, and this modifier on it; BLIP_REMOVE_MODIFIER with the same key takes it off.',
    },
  },
  {
    ...DEFAULTS,
    kind: 'blip_colors',
    title: 'Blip colours',
    singular: 'colour',
    picture: 'swatch',
    section: 'blips',
    about: 'The game’s named colours, each with its RGBA, from its colour table. Blip styles and modifiers name their colour by one of these keys, and so do markers; a blip takes a colour from its style or a modifier. The game keeps three more colours beside each (assumed: for its colour-blind settings).',
    use: { kind: 'hash', note: 'Styles, modifiers and markers carry this key; a script gives a blip a colour through a style or a modifier that has it.' },
  },
  {
    ...DEFAULTS,
    kind: 'marker_types',
    title: 'Marker types',
    singular: 'marker type',
    section: 'markers',
    about: 'The game’s three marker shapes, each drawn with a model of its own. The game makes a marker with _CREATE_MARKER from a structure (the type’s key, a position, a colour key, a rotation in radians, a scale), which a script cannot build. The names are proven by their hashes, and the game’s marker table links each type to its model.',
    use: null,
  },
  {
    ...DEFAULTS,
    kind: 'marker_colors',
    title: 'Marker colours',
    singular: 'marker colour',
    picture: 'swatch',
    section: 'markers',
    about: 'The colours the game’s own scripts give markers. A marker’s colour is a key of the same colour table as the blip colours.',
    use: { kind: 'hash', note: 'The marker structure carries this key as its colour.' },
  },
  ...EFFECT_KIND_SPECS,
];

/** The weapon spec an attachment's example gives when no spec lists the attachment. */
export const EXAMPLE_WEAPON_SPEC = 'weaponspec_autorifle_assault_default';

/** The weapon attachments and vehicle parts: name rows, under the game's own heading. */
export const PARTS_KIND_SPECS: CatalogKindSpec[] = [
  {
    ...DEFAULTS,
    kind: 'weapon_attachments',
    title: 'Weapon upgrades and attachments',
    singular: 'weapon attachment',
    rows: 'names',
    pageSize: CATALOG_NAMES_PAGE,
    takes: ['_ADD_WEAPON_OBJECT_COMPONENTS', '_REMOVE_WEAPON_OBJECT_COMPONENT', '_IS_WEAPON_MOD_ON_WEAPON_OBJECT'],
    about:
      'Every upgrade the game has for a weapon: parts (weaponmod_: sights, muzzles and suppressors, stocks, grips, magazines), decorations (weapondeco_: tints, finishes, patterns and one-off skins) and kits (weaponkit_, a set of them). Each is in a slot, the list’s filter. A page lists the weapon specs that take it; decorations in no list may still fit through a group the game names by hash only. What a part changes is not read from the game.',
    use: {
      kind: 'code',
      code: "Command.Register('fitted', function(player)\n    if not player then return end\n    player:GiveWeapon('{fits}', { attachments = { {key} } })\nend)",
      note: 'Gives the player the weapon with this attachment: the server keeps it with the weapon and every game puts it on, the player’s own and their stand-in elsewhere. The game skips an attachment the weapon does not take. Tints and kits are not tried in the game yet.',
    },
  },
  {
    ...DEFAULTS,
    kind: 'vehicle_parts',
    title: 'Vehicle parts',
    singular: 'vehicle part',
    rows: 'names',
    pageSize: CATALOG_NAMES_PAGE,
    takes: ['VI_APPLY_VEHICLE_LOOK_RECIPE', 'VI_REMOVE_VEHICLE_LOOK_RECIPE'],
    about:
      'Every part a vehicle of the game carries: paint, liveries, wheels, body parts and the performance parts (engine, transmission, induction, intakes, brakes, with numbered levels). The slot is the list’s filter. A part’s key is the hash of its own name without vehiclemod_ (that name is its shop item). Parts known by their key only have no name the game holds; a vehicle’s page lists every part it carries by slot, and its upgrades.',
    use: {
      kind: 'code',
      code: "Command.Register('part', function(player)\n    if not player then return end\n    local vehicle = player:GetVehicle()\n    if not vehicle then return end\n    local now = vehicle:GetParts() or {}\n    local parts = now.parts or {}\n    parts[#parts + 1] = {key}\n    vehicle:SetParts({ preset = now.preset, parts = parts })\nend)",
      note: 'Adds this part to the shared vehicle the player is in, keeping the parts it has: SetParts replaces the list, and every game fits it once the car stands still and empty. A part the vehicle does not take is skipped.',
    },
  },
];

/** `weapon_specs` → Weapon specs. */
function words(kind: string) {
  const spaced = kind.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** A kind's spec: its entry above, or the defaults for a kind the data has and this file not. */
export function catalogKindSpec(kind: string): CatalogKindSpec {
  const known = [...CATALOG_KIND_SPECS, ...PARTS_KIND_SPECS].find((spec) => spec.kind === kind);
  if (known) return known;
  const title = words(kind);
  return { ...DEFAULTS, kind, title, singular: title.toLowerCase().replace(/s$/, '') };
}

/** Kinds of fewer entries keep their full entries in one file; larger ones shard them. */
export const CATALOG_ONE_FILE = 500;

/** Hex digits after `0x` that name a shard of keys: 256 shards. */
export const SHARD_DIGITS = 2;

/** Pages loaded ahead after the current one. */
const PAGES_LOADED_AHEAD = 3;

/** A hash's shard: the first SHARD_DIGITS hex digits after its `0x`, lower case. */
export function hashShard(hash: string) {
  return hash.slice('0x'.length, '0x'.length + SHARD_DIGITS).toLowerCase();
}

/**
 * The pages to load ahead once page `current` of `pages` is shown: the next three, the first
 * and the last, inside the range, without the current one or repeats.
 */
export function preloadPages(current: number, pages: number): number[] {
  const pageNumbers: number[] = [];
  const ahead = Array.from({ length: PAGES_LOADED_AHEAD }, (_, i) => current + 1 + i);
  for (const pageNumber of [...ahead, 1, pages]) {
    if (pageNumber >= 1 && pageNumber <= pages && pageNumber !== current && !pageNumbers.includes(pageNumber)) pageNumbers.push(pageNumber);
  }
  return pageNumbers;
}

/** The address part of an entry's shard: `all`, or the first two hex digits of its slug's JOAAT. */
export function catalogShard(count: number, joaatOfSlug: string) {
  return count < CATALOG_ONE_FILE ? 'all' : hashShard(joaatOfSlug);
}
