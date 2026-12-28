// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The documentation data, as docs-build/ makes it from content/ (scripts/sync-docs.py copies that
 * from romevi-server). The small part (the sidebar, the data files' addresses) is
 * in the bundle as `virtual:docs`; the rest is JSON fetched when a page needs it.
 */
import type { CatalogKindSpec } from './catalog-kinds';

export type Audience = 'owners' | 'developers' | 'players' | 'all';

/** A guide in the sidebar. */
export interface GuideRef {
  /** `owners/install`; `owners` for owners/index.md; `` for the home page. */
  path: string;
  url: string;
  title: string;
  description: string;
  audience: Audience;
  section: string;
  /** The data file with its HTML (a key of `DocsManifest.files`). */
  file: string;
}

export interface NavSection {
  title: string;
  pages: GuideRef[];
}

export interface NavAudience {
  id: Exclude<Audience, 'all'>;
  title: string;
  sections: NavSection[];
}

export interface Heading {
  id: string;
  text: string;
  level: 2 | 3;
}

/** A guide's data file. */
export interface GuideData {
  html: string;
  headings: Heading[];
}

export interface ReferenceKindInfo {
  kind: string;
  /** Plural, for the index: Commands. */
  title: string;
  description: string;
  count: number;
}

/** A class, a group or a value type, as the index and the sidebar list it. */
export interface ClassInfo {
  name: string;
  /** class, group or value. */
  kind: string;
  sides: string[];
  /** Inline HTML. */
  summary: string;
  extends: string | null;
  /** The data file with its page (a key of `DocsManifest.files`). */
  file: string;
  /** How many members of each kind it has. */
  counts: { property: number; function: number; method: number; hook: number; page: number };
}

/** A value of a filter and how many entries have it. */
export interface CatalogCount {
  value: string;
  count: number;
}

/**
 * A kind of the catalog as the site shows it: its spec (`catalog-kinds.ts`) and what its data
 * holds. Its files are one group (`DocsManifest.groups[group]` is the group's address):
 *
 *   p/<n>.json     page n (1-based), `CatalogPageFile`
 *   e/<xx>.json    full entries by the first two hex digits of their slug's JOAAT, or e/all.json
 *                  (`entries: 'all'`); none for a kind of names alone (`entries: 'none'`)
 *   k/<xx>.json    names alone: model key → name, by the key's first two hex digits (empty for a
 *                  kind of dictionaries, which go by their JOAAT only)
 *   j/<xx>.json    names alone: JOAAT → name (a dictionary's row), the same way
 */
export interface CatalogKindInfo extends CatalogKindSpec {
  count: number;
  /** How many have a name; the others are known by their key only. */
  named: number;
  pages: number;
  /** How many have a picture. */
  images: number;
  /** A names kind with pictures: the address they are under, each `<name>.webp`. */
  pictures?: string;
  /** The group's name, a key of `DocsManifest.groups`. */
  group: string;
  entries: 'all' | 'shards' | 'none';
  /** The `class` values, most common first. */
  classes: CatalogCount[];
  /** The `character` values (clothing), when any entry has one. */
  characters: CatalogCount[];
  /** Peds: how many have a wardrobe, their outfits (how many named) and the pieces those hold. */
  wardrobes?: CatalogWardrobeCounts;
}

export interface CatalogWardrobeCounts {
  peds: number;
  outfits: number;
  named: number;
  pieces: number;
}

/**
 * An outfit of a ped's wardrobe: its name hash (0x + 8 hex), its name where the hash spells one
 * (`outfit_03`), 1 when the game may pick it by itself for a ped of the model and that pick's
 * weight, its main garments in body order (from the drawable labels), and its pieces (indices
 * into the wardrobe's `pieces`, in the kit's order).
 */
export type WardrobeOutfit = [hash: string, name: string | null, picked: 0 | 1, weight: number | null, description: string | null, pieces: number[]];

/** Where each field of a `WardrobeOutfit` sits. */
export const OUTFIT_FIELD = { hash: 0, name: 1, picked: 2, weight: 3, description: 4, pieces: 5 } as const;

/**
 * A piece: an item in a state. Its item key (0x + 8 hex), its category (a word where the hash
 * spells one, else 0x + 8 hex), the item word of its drawable's label, its state's key (absent:
 * `base`), and the address of its clothing entry; the trailing ones absent when null.
 */
export type WardrobePiece = [key: string, category: string, description?: string | null, state?: string | null, clothing?: string | null];

/** Where each field of a `WardrobePiece` sits. */
export const PIECE_FIELD = { key: 0, category: 1, description: 2, state: 3, clothing: 4 } as const;

/** A ped's wardrobe on its own page: its kit file's item count, its outfits and their pieces. */
export interface CatalogWardrobe {
  items: number;
  outfits: WardrobeOutfit[];
  pieces: WardrobePiece[];
}

export interface CatalogInfo {
  gameBuild: string;
  kinds: CatalogKindInfo[];
}

/** An entry as a list shows it: the page files' and the search API's rows. */
export interface CatalogRow {
  name: string | null;
  hash: string;
  joaat?: string;
  display_name?: string;
  class?: string;
  character?: string;
  image?: string;
  /** A colour (blip colours, styles): RGBA as 8 hex digits; hair colours from root to tip, joined by `-`. */
  swatch?: string;
}

/**
 * A line of a names kind that holds more than a name (`animations.txt`): a clip dictionary, its
 * clips' names, `scripts` when the game's own scripts name it, `more` when it has more clips than
 * the list holds.
 */
export interface CatalogDictionaryRow {
  name: string;
  clips: string[];
  scripts?: true;
  more?: true;
}

/** An item of a list: an entry's row, a dictionary, or for a names kind a name. */
export type CatalogItem = CatalogRow | CatalogDictionaryRow | string;

/** A page file: rows, or for a names kind its names. */
export interface CatalogPageFile {
  items: CatalogItem[];
  /** A names kind: which items have a picture, a hex digit per four, lowest bit first; left out when none has. */
  pictures?: string;
}

/** A page as a list shows it, from a page file or from the search API. */
export interface CatalogPage {
  items: CatalogItem[];
  /** As in `CatalogPageFile`; absent too for a search's names, whose pictures are just tried. */
  pictures?: string;
  total: number;
  page: number;
  pages: number;
}

export interface DocsManifest {
  home: GuideRef;
  audiences: NavAudience[];
  /** The site's own pages (Use with AI). */
  extra: GuideRef[];
  referenceKinds: ReferenceKindInfo[];
  /** Every class and group, by name. */
  classes: ClassInfo[];
  natives: { count: number; callable: number; documented: number; gameBuild: string; rule: string; domains: number };
  /** Null until a catalog has been synced. */
  catalog: CatalogInfo | null;
  source: { commit: string | null; date: string | null };
  /** Data file name → its address (hashed, cached for good). */
  files: Record<string, string>;
  /** Group name → its address, a folder of data files (hashed together, cached for good). */
  groups: Record<string, string>;
  /** An old reference id → the id that took its place (shared/reference-aliases.json). */
  aliases: Record<string, string>;
}

/** Markdown fields of the reference arrive as HTML. */
export interface Param {
  name: string;
  type: string;
  optional?: boolean;
  variadic?: boolean;
  doc: string;
  choices?: string[];
}

export interface Example {
  title: string;
  /** Highlighted HTML of the Lua, with its copy button. */
  html: string;
  /** A page example's JavaScript, highlighted the same way. */
  page?: string;
}

/** One entry of the reference that has a page of its own (classes and natives aside). */
export interface RefEntry {
  id: string;
  kind: string;
  name: string;
  /** Inline HTML. */
  summary: string;
  /** Block HTML, may be empty. */
  description: string;
  /** Where it applies: sides of a global, contexts of a command. */
  sides: string[];
  /** active, ignored, refused, read; absent when it has none. */
  status?: string;
  /** A group for the kind's index (topic, console group, status). */
  group: string;
  signature?: string;
  params: Param[];
  returns: { type: string; name?: string; doc: string }[];
  fields: Param[];
  examples: Example[];
  /** Label → value rows: default, usage, takes, range, ace… (value HTML). */
  facts: [string, string][];
  see: string[];
  since?: string | null;
}

/** A member of a class: a property, a function, a method, a hook, or a member of the page's object. */
export interface Member {
  id: string;
  /** property, function, method, hook, page; `call` for a class that is called to make one. */
  kind: string;
  name: string;
  /** Its anchor on the class's page. */
  anchor: string;
  /** Where it works: server, ingame. */
  sides: string[];
  /** How it is written: `player:SetHealth(health: number) → boolean, reason?`. */
  signature: string;
  /** Inline HTML. */
  summary: string;
  /** Block HTML, may be empty. */
  description: string;
  /** A function's or method's parameters; a hook's parameters before its handler. */
  params: Param[];
  /** What a hook's handler gets. */
  args: Param[];
  returns: { type: string; doc: string }[];
  /** The reason words it may give with `false`. */
  reasons: string[];
  /** It needs a thread: it waits. */
  waits: boolean;
  /** A hook that asks: returning false refuses. */
  asks: boolean;
  examples: Example[];
  see: string[];
  since: string | null;
}

/** A class's or group's page: everything on it. */
export interface ClassPage {
  id: string;
  name: string;
  kind: string;
  sides: string[];
  /** What it builds on, nearest first: Pickup → Object, Entity. */
  extends: string[];
  summary: string;
  description: string;
  /** A class called to make one: `Vector3(x, y, z)`. */
  call: Member | null;
  /** A value type's operators (HTML of the operand and result types). */
  operators: { op: string; symbol: string; with: string | null; returns: string }[];
  properties: Member[];
  functions: Member[];
  methods: Member[];
  hooks: Member[];
  /** The page's `Nui` object (on the Nui group's page only). */
  page: Member[];
  /** What it gets from the classes it builds on. */
  inherited: { from: string; members: { id: string; kind: string; name: string; summary: string }[] }[];
  /** The tables its members take or give. */
  shapes: RefEntry[];
  examples: Example[];
  see: string[];
}

/** The natives' compact index: columns, one row per native. */
export interface NativesIndex {
  domains: string[];
  confidences: string[];
  /** [name, domain index, hash without 0x, confidence index, flags, aliases joined by space] */
  rows: [string, number, string, number, number, string][];
}

// Flags of a native row, one bit each.
/** The native has its documentation. */
export const NATIVE_DOCUMENTED = 1;
/** The native cannot be called (unnamed, or it crashes the game). */
export const NATIVE_REFUSED = 2;
/** The native has examples. */
export const NATIVE_EXAMPLES = 4;

/** How sure a name, or that a parameter takes a list, is: from the game itself, or a conclusion. */
export type Sureness = 'proven' | 'concluded';

export interface NativeParam {
  name: string;
  type: string;
  /** The list of values it takes. */
  values?: { list: string; sure: Sureness };
  /** Where no list is known: the numbers the game's own scripts give it. */
  seen?: { kind: 'flags' | 'values'; values: number[] };
}

/** One value of a list: a number, or for flags the bit's place (0 is the lowest). */
export interface ListValue {
  value: number;
  name?: string;
  sure?: Sureness;
  meaning?: string;
}

/** A list of flags, of numbers, or of names passed as strings (values/<id>.json). */
export interface ValueList {
  id: string;
  title: string;
  kind: 'flags' | 'values' | 'names';
  about: string;
  /** One line of Lua, `{value}` or `{combined}` in the value's place. */
  example?: string;
  members: { name: string; url: string }[];
  values: ListValue[];
  uses: { native: string; parameter: string; sure: Sureness }[];
}

/** A list in the index of lists (values-index.json). */
export interface ValueListRow extends Pick<ValueList, 'id' | 'title' | 'kind' | 'about'> {
  count: number;
  named: number;
  /** The natives that take it. */
  natives: string[];
}

export interface Native {
  name: string;
  /** The domain scripts call it in: `Native.Entity.…`. */
  domain: string;
  hash: string;
  params: NativeParam[];
  returns: string;
  confidence: string;
  /** Older names, for search only. */
  aliases: string[];
  refused: string | null;
  documented: boolean;
  examples: Example[];
}

/** A searchable thing that is not a native (those come from the natives index). */
export interface SearchDoc {
  /** Title. */
  t: string;
  /** Address. */
  u: string;
  /** guide · section · class · method · hook · command · … */
  k: string;
  /** A member's own name (GetHealth), so the bare name finds it too. */
  n?: string;
  /** Where: the guide's title for a section, the summary for an entry. */
  s: string;
  /** Text to match (plain). */
  x: string;
  /** Audience of a guide. */
  a?: string;
}

export interface CatalogEntry {
  /** Null for the few peds known only by their key. */
  name: string | null;
  /** Clothing: whose garment it is (Jason, Lucia, Both, Other peds, Unknown). */
  character?: string;
  /** Models: the 64-bit model key. Weapons: the 32-bit JOAAT. */
  hash: string;
  /** Models: the 32-bit JOAAT name hash. */
  joaat?: string;
  display_name?: string;
  /** Where the display name comes from: `shop` (the game's own label), `colour-set`, `description` (written for this list), … */
  display_name_source?: string;
  /** How the name was found: `hash` (it follows the game's naming and its hash is the entry's). */
  name_source?: string;
  class?: string;
  stats?: Record<string, unknown>;
  image?: string;
  image_via?: string;
  /** What to know about the picture (a base item in plain grey). */
  picture_note?: string;
  /** Why it has no picture. */
  no_picture?: string;
  /** Peds: its wardrobe (on its own page; the lists and the API have its counts only). */
  wardrobe?: CatalogWardrobe;
  /** Particle effects: whether it goes on until it is stopped. */
  looped?: boolean;
  /** Why a script cannot use it, in place of an example. */
  no_use?: string;
  /** Clothing: the peds whose wardrobe kits hold it (names, or model keys), the first few, and how many in all. */
  peds?: string[];
  peds_count?: number;
  /** A colour (blip colours, styles): RGBA as 8 hex digits. */
  swatch?: string;
  /**
   * Stats whose values are other entries: the stat's key → `<kind>/<slug>` (or a list of them, one
   * per value, in the same order); `objects?q=<name>` for an object.
   */
  links?: Record<string, string | string[]>;
  /** Weapon attachments: the weapon specs whose list has it. Vehicle parts: the models that carry it, when few. */
  fits?: string[];
  /** A weapon kit: the attachments it puts on. */
  contents?: string[];
  /** Vehicles: the performance parts by slot, lowest level first. */
  upgrades?: CatalogUpgrades;
  /** Vehicles: every part its specs carry by slot (on its page; the lists and the API have the counts). */
  parts?: CatalogSlots | CatalogSlotsCount;
  /** Weapon specs: the attachments its list has by slot (on its page; the lists and the API have the counts). */
  attachments?: CatalogSlots | CatalogSlotsCount;
}

/** Names (or 0x keys) by slot. */
export type CatalogSlots = Record<string, string[]>;

/** What the lists keep of `CatalogSlots`: how many, in how many slots. */
export interface CatalogSlotsCount {
  parts: number;
  slots: number;
}

/** A vehicle's performance parts: a slot of one list, or of families (turbo or supercharger). */
export type CatalogUpgrades = Record<string, string[] | Record<string, string[]>>;
