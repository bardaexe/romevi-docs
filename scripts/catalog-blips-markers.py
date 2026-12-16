#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Build the catalog's blip and marker lists, and merge them into the local catalog.json.

    python -I scripts/catalog-blips-markers.py build [--out <staging.json>] [--catalog-dir <dir>]
        [--findings <dir>] [--names <blip-names.tsv>] [--found <style-names-found.tsv>]
    python -I scripts/catalog-blips-markers.py merge <staging.json> <catalog.json> [--catalog-dir <dir>]

`build` writes the staging file (default: <catalog-dir>/staging/blips-markers.json) with six
lists, and `sources` and `counts` for them:

  blip_icons      the game's blip icons (sprites): every icon of the live icon table, and every
                  texture of the `blips` texture dictionary; JOAAT of the texture name is the
                  icon key SET_BLIP_SPRITE takes. Picture: the texture.
  blip_styles     every key of the live style table that is not a named modifier; the key
                  BLIP_ADD_FOR_COORDS, BLIP_ADD_FOR_ENTITY, BLIP_ADD_FOR_RADIUS, _BLIP_ADD_FOR_STYLE
                  and _BLIP_SET_STYLE take. With its parent, icon, colour and overlays (its own or
                  inherited). Picture: its icon's.
  blip_modifiers  the named BLIP_MODIFIER_ keys of the same table: BLIP_ADD_MODIFIER and
                  BLIP_REMOVE_MODIFIER take them. With the colour and overlays each carries.
  blip_colors     every colour of the game's colour table (data/ui/loose/main_colortable), with
                  its RGBA: the colours styles, modifiers and markers name.
  marker_types    the three marker types of data/effects/markers, with the model each draws.
  marker_colors   the colours the game's own scripts give markers.

`merge` puts those lists into catalog.json, replacing a list of the same name and its
`sources` and `counts` entries, and leaves every other list and key as it is. Keep a copy first.
The staging file's pictures are relative to the catalog folder (blips/<texture>.webp); merged
into a catalog.json elsewhere they are made relative to it (absolute on another drive).

Inputs (all local; nothing here is published but names, keys, RGBA and pictures):

  <catalog-dir>/blips/<texture>.webp           the pictures (romevi-catalog/blips-from-game.py)
  <catalog-dir>/blips-data/textures.tsv        name, width, height of each texture
  <catalog-dir>/blips-data/colours.tsv         key, rgba, sets: the colour table
  <catalog-dir>/blips-data/marker-types.tsv    key, model_key
  <findings>/blip-styles.tsv                   the live style table: style_key, parent_key, ...
  <findings>/blip-style-properties.tsv         per style: icon_key, colour_key, overlays
  <findings>/blip-icons.tsv                    the live icon table: icon_key, texture_name
  <findings>/blip-style-names.tsv              BLIP_STYLE_ names proven against the style table
  <names>                                      names the game holds as text (name, joaat, group)
  <found>                                      names found by a word search (name, joaat, words,
                                               note: ok / ambiguous / chance match likely)

Names. A key gets a name only when the JOAAT of the name is that key: a texture name of the
dictionary, a name the game holds as text, or a name found by a word search over the words of
those names (this script runs one more: a colour word or two after `color_`, a texture name's
words after `blip_modifier_` and `blip_style_`). Three-word colour names the search flagged are
left out; a key two names hash to keeps the one with fewer words and says so. A key with no name
is listed by its key alone (name null). Standard library only.
"""

import argparse
import collections
import csv
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import hex32, joaat, model_key  # noqa: E402


CATALOG = Path(r"C:\Project Americas\romevi-catalog")
FINDINGS = Path(r"D:\romevi-dumps\findings")
NAMES = Path(r"D:\romevi-dumps\blip-names.tsv")
FOUND = Path(r"D:\romevi-dumps\scriptwork\style-names-found.tsv")

LISTS = ("blip_icons", "blip_styles", "blip_modifiers", "blip_colors", "marker_types", "marker_colors")

# How a name was proven, best first.
TEXTURE = "texture"  # a texture name of the game's `blips` dictionary
GAME_TEXT = "game-text"  # a name the game holds as text
WORD_SEARCH = "word-search"  # a word search: the JOAAT of the name is a key of the game's table
EVIDENCE_WORDS = {
    TEXTURE: "the name of its texture in the game's blip texture dictionary",
    GAME_TEXT: "the game holds the name as text",
    WORD_SEARCH: "a word search: the hash of the name is a key of the game's table",
}
RANK = {TEXTURE: 0, GAME_TEXT: 1, WORD_SEARCH: 2}

# Colour words for the two-word colour search (color_<a>_<b>).
COLOUR_WORDS = (
    "red green blue yellow orange purple pink white black grey gray brown gold silver bronze teal "
    "cyan magenta violet lime navy beige cream light dark mid bright pale deep soft neon mission "
    "story side heist objective waypoint friendly enemy neutral police cop player personal partner "
    "companion buddy gang heat wanted cash money debug default blip text background accent primary "
    "secondary hud map radar disabled active inactive selected highlight warning danger success "
    "error info positive negative alert critical low high medium value store shop activity "
    "collectible trophy meter stamina health adrenaline special ability jason lucia vehicle weapon "
    "ammo reticle minimap menu route gps area safe safehouse property fence robbery pocket bank "
    "payment app offshore stash blank unique new locked complete available unavailable platinum "
    "dimmed tint plain base"
).split()

# The game's own scripts give markers these colours (natives-research.md, 3.1).
MARKER_SCRIPT_COLOURS = (0x0490DEB3, 0xF46AE392, 0x561646E4)
# ... and these two of the three types (the cylinder is not used by them).
MARKER_SCRIPT_TYPES = (0xEC032ADD, 0x0C5B4035)
MARKER_MODELS = ("prop_am_ic_cr_arrow_1", "prop_am_ic_cr_cylinder_1", "prop_am_ic_cr_ring_1")

ICON_CLASS_MIN = 5  # icon classes with fewer members are "other"
STYLE_CLASS_MIN = 4  # style classes with fewer members are "other"
MIN_WORD_LENGTH = 2  # the shortest word the vocabulary keeps
MAX_WORD_LENGTH = 20  # the longest word the vocabulary keeps
MAX_COLOUR_WORDS = 2  # word-search colour names with more words are chance matches


def read_tsv(path):
    with open(path, encoding="utf-8") as handle:
        return list(csv.DictReader(handle, delimiter="\t"))


def key_of(text):
    text = (text or "").strip()
    return int(text, 16) if text else 0


class Names:
    """Proven names by key: the best evidence wins; a second name for a key is noted."""

    def __init__(self):
        self.by_key = {}
        self.others = collections.defaultdict(set)

    def offer(self, key, name, evidence, words=None):
        if joaat(name) != key:
            raise ValueError(f"{name} is not the name of {hex32(key)}")
        words = words if words is not None else len(name.split("_"))
        have = self.by_key.get(key)
        have_name, have_evidence, have_words = have if have else (None, None, None)
        if have and have_name.lower() == name.lower():
            if RANK[evidence] < RANK[have_evidence]:
                self.by_key[key] = (have_name, evidence, have_words)
            return
        if have is None or (RANK[evidence], words) < (RANK[have_evidence], have_words):
            if have:
                self.others[key].add(have_name)
            self.by_key[key] = (name, evidence, words)
        else:
            self.others[key].add(name)

    def get(self, key):
        return self.by_key.get(key)


def vocabulary(*lists):
    words = set()
    for names in lists:
        for name in names:
            for word in re.split(r"[^a-z0-9]+", name.lower()):
                if MIN_WORD_LENGTH <= len(word) <= MAX_WORD_LENGTH and not re.fullmatch(r"[0-9a-f]{8}", word):
                    words.add(word)
    return words


def load(args):
    catalog_dir, findings = args.catalog_dir, args.findings
    data = {
        "textures": {row["name"]: (int(row["width"]), int(row["height"])) for row in read_tsv(catalog_dir / "blips-data" / "textures.tsv")},
        "colours": {key_of(row["key"]): row["sets"].split(",") for row in read_tsv(catalog_dir / "blips-data" / "colours.tsv")},
        "marker_types": [(key_of(row["key"]), key_of(row["model_key"])) for row in read_tsv(catalog_dir / "blips-data" / "marker-types.tsv")],
        "styles": {key_of(row["style_key"]): row for row in read_tsv(findings / "blip-style-properties.tsv")},
        "icons": {key_of(row["icon_key"]): (row["texture_name"] or "").strip() for row in read_tsv(findings / "blip-icons.tsv")},
        "style_names": read_tsv(findings / "blip-style-names.tsv"),
        "game_text": read_tsv(args.names),
        "found": read_tsv(args.found),
        "pictures": catalog_dir / "blips",
    }
    # The style table's keys and parents, as the earlier findings have them, must agree.
    for row in read_tsv(findings / "blip-styles.tsv"):
        key = key_of(row["style_key"])
        if key not in data["styles"] or key_of(data["styles"][key]["parent_key"]) != key_of(row["parent_key"]):
            sys.exit(f"blip-style-properties.tsv and blip-styles.tsv disagree on {hex32(key)}")
    return data


def find_names(data):
    """Names of icons, style-table keys and colours, each with its evidence."""
    icons, styles, colours = Names(), Names(), Names()
    style_keys, icon_keys, colour_keys = set(data["styles"]), set(data["icons"]), set(data["colours"])

    for name in data["textures"]:
        icons.offer(joaat(name), name, TEXTURE)
    for key, name in data["icons"].items():
        if name:
            icons.offer(key, name, TEXTURE if name in data["textures"] else GAME_TEXT)
    for row in data["game_text"]:
        name, key = row["name"].strip(), key_of(row["joaat"])
        if key in icon_keys and row["group"] == "blip_":
            icons.offer(key, name, GAME_TEXT)
        elif key in style_keys:
            styles.offer(key, name.upper(), GAME_TEXT)
        elif key in colour_keys and row["group"] in ("color_", "hud_colour_"):
            colours.offer(key, name.upper(), GAME_TEXT)
    for row in data["style_names"]:
        key = key_of(row["joaat"])
        if key in style_keys:
            styles.offer(key, row["name"].upper(), WORD_SEARCH)
    for row in data["found"]:
        name, key, words = row["name"].upper(), int(row["joaat"], 16), int(row["words"])
        if name.startswith("COLOR_"):
            # Three-word colour hits are chance matches or ambiguous: left out.
            if key in colour_keys and words <= MAX_COLOUR_WORDS and row["note"] in ("ok", "ambiguous"):
                colours.offer(key, name, WORD_SEARCH, words)
        elif key in style_keys:
            styles.offer(key, name, WORD_SEARCH, words)

    # This script's own search.
    words = vocabulary(data["textures"], (icon_name for icon_name, *_ in icons.by_key.values()), (row["name"] for row in data["game_text"]), (row["name"] for row in data["found"]))
    tails = [texture[len("blip_") :] for texture in data["textures"]]
    for word in sorted(words | set(tails)):
        for prefix in ("blip_style_", "blip_modifier_", ""):
            if prefix == "" and word in tails:
                continue
            key = joaat(prefix + word)
            if key in style_keys:
                styles.offer(key, (prefix + word).upper() if prefix else word, WORD_SEARCH, len(word.split("_")))
        key = joaat("color_" + word)
        if key in colour_keys and "_" not in word:
            colours.offer(key, ("color_" + word).upper(), WORD_SEARCH, 1)
    for first in COLOUR_WORDS:
        for second in COLOUR_WORDS:
            key = joaat(f"color_{first}_{second}")
            if key in colour_keys:
                colours.offer(key, f"COLOR_{first}_{second}".upper(), WORD_SEARCH, words=2)
    return icons, styles, colours


def class_of(name, prefix, smallest, counts=None):
    word = name[len(prefix) :].split("_")[0] if name and name.lower().startswith(prefix.lower()) else ""
    if not word or (counts is not None and counts[word] < smallest):
        return "other"
    return word.lower()


def picture(data, texture):
    path = data["pictures"] / f"{texture}.webp"
    return f"blips/{texture}.webp" if path.is_file() else None


def rgba_words(hex8):
    """The bytes of an RRGGBBAA colour, as decimal numbers."""
    return ", ".join(str(byte) for byte in bytes.fromhex(hex8[: len("RRGGBBAA")]))


def build(data):
    icons, names, colour_names = find_names(data)
    styles = data["styles"]

    def name_of(names_, key):
        found = names_.get(key)
        return found[0] if found else None

    def slug(names_, key):
        return name_of(names_, key) or hex32(key)

    # A modifier is a named BLIP_MODIFIER_ key; every other key of the table is a style.
    modifier_keys = {style_key for style_key in styles if (name_of(names, style_key) or "").startswith("BLIP_MODIFIER_")}
    parent = {style_key: key_of(style["parent_key"]) for style_key, style in styles.items()}
    own_icon = {style_key: key_of(style["icon_key"]) for style_key, style in styles.items() if style["icon_key"]}
    own_colours = {style_key: [key_of(colour) for colour in style["colour_key"].split(",")] for style_key, style in styles.items() if style["colour_key"]}
    own_overlays = {style_key: [tuple(key_of(part) for part in overlay.split(":")) for overlay in style["overlays"].split(",")] for style_key, style in styles.items() if style["overlays"]}

    def inherited(table, key):
        """(value, the style it comes from) along the parent chain, or (None, None)."""
        seen = set()
        while key and key not in seen:
            seen.add(key)
            if key in table:
                return table[key], key
            key = parent.get(key, 0)
        return None, None

    def link_to(kind, names_, key):
        return f"{kind}/{slug(names_, key)}"

    def style_kind(key):
        return "blip_modifiers" if key in modifier_keys else "blip_styles"

    # Icons.
    icon_entries = []
    style_uses = collections.defaultdict(list)  # icon key → styles with it as their own icon
    overlay_uses = collections.defaultdict(list)  # icon key → styles and modifiers with it as an overlay
    colour_uses = collections.defaultdict(list)  # colour key → styles and modifiers that set it
    for style_key in sorted(styles, key=lambda style_key: (name_of(names, style_key) is None, name_of(names, style_key) or "", style_key)):
        if style_key in own_icon:
            style_uses[own_icon[style_key]].append(style_key)
        for icon, colour in own_overlays.get(style_key, []):
            overlay_uses[icon].append(style_key)
            colour_uses[colour].append(style_key)
        for colour in own_colours.get(style_key, []):
            colour_uses[colour].append(style_key)

    all_icon_keys = set(data["icons"]) | {joaat(texture) for texture in data["textures"]}
    icon_names = {icon_key: name_of(icons, icon_key) for icon_key in all_icon_keys}
    counts = collections.Counter(class_of(icon_name, "blip_", 0) for icon_name in icon_names.values() if icon_name)
    for key in sorted(all_icon_keys):
        name = icon_names[key]
        entry = {"name": name, "hash": hex32(key)}
        if name:
            entry["class"] = class_of(name, "blip_", ICON_CLASS_MIN, counts)
        stats, links = {}, {}
        if name and name in data["textures"]:
            entry["image"] = picture(data, name)
            width, height = data["textures"][name]
            stats["Picture"] = f"{width} × {height}, the game's own texture"
        elif name:
            # An animated or static variant whose base texture is in the dictionary.
            base = re.sub(r"_(animated|static|ticker)$", "", name)
            if base != name and base in data["textures"]:
                entry["image"] = picture(data, base)
                entry["image_via"] = base
        if key not in data["icons"]:
            stats["In the icon table"] = "No: the game did not load it as a blip icon, so SET_BLIP_SPRITE may show nothing for it"
        users = style_uses.get(key, [])
        if users:
            stats["Styles with this icon"] = [slug(names, style_key) for style_key in users]
            links["Styles with this icon"] = [link_to(style_kind(style_key), names, style_key) for style_key in users]
        users = overlay_uses.get(key, [])
        if users:
            stats["Overlay of"] = [slug(names, style_key) for style_key in users]
            links["Overlay of"] = [link_to(style_kind(style_key), names, style_key) for style_key in users]
        if name:
            stats["Name from"] = EVIDENCE_WORDS[icons.get(key)[1]]
        entry["stats"] = stats
        if links:
            entry["links"] = links
        icon_entries.append(entry)

    def swatch(colour):
        sets = data["colours"].get(colour)
        return sets[0] if sets else None

    def style_entry(key, kind):
        name = name_of(names, key)
        entry = {"name": name, "hash": hex32(key)}
        stats, links = {}, {}
        parent_key = parent.get(key)
        if parent_key:
            stats["Parent"] = slug(names, parent_key)
            links["Parent"] = link_to(style_kind(parent_key), names, parent_key)
        icon, source = inherited(own_icon, key)
        if icon:
            stats["Icon"] = slug(icons, icon)
            links["Icon"] = link_to("blip_icons", icons, icon)
            if source != key:
                stats["Icon from"] = slug(names, source)
                links["Icon from"] = link_to(style_kind(source), names, source)
            texture = name_of(icons, icon)
            if texture in data["textures"]:
                entry["image"] = picture(data, texture)
                entry["image_via"] = texture
        colours, source = inherited(own_colours, key)
        if colours:
            stats["Colour" if len(colours) == 1 else "Colours"] = [slug(colour_names, colour) for colour in colours]
            links["Colour" if len(colours) == 1 else "Colours"] = [link_to("blip_colors", colour_names, colour) for colour in colours]
            if source != key:
                stats["Colour from"] = slug(names, source)
                links["Colour from"] = link_to(style_kind(source), names, source)
            if swatch(colours[0]):
                entry["swatch"] = swatch(colours[0])
        overlays = own_overlays.get(key, [])
        if overlays:
            stats["Overlay icons"] = [slug(icons, i) for i, _ in overlays]
            links["Overlay icons"] = [link_to("blip_icons", icons, i) for i, _ in overlays]
            stats["Overlay colours"] = [slug(colour_names, colour) for _, colour in overlays]
            links["Overlay colours"] = [link_to("blip_colors", colour_names, colour) for _, colour in overlays]
            if "image" not in entry:
                texture = name_of(icons, overlays[0][0])
                if texture in data["textures"]:
                    entry["image"] = picture(data, texture)
                    entry["image_via"] = texture
        children = [child for child, parent_of_child in parent.items() if parent_of_child == key]
        children.sort(key=lambda child: (name_of(names, child) is None, name_of(names, child) or "", child))
        if children:
            stats["Styles built on it"] = [slug(names, child) for child in children]
            links["Styles built on it"] = [link_to(style_kind(child), names, child) for child in children]
        if name:
            found = names.get(key)
            stats["Name from"] = EVIDENCE_WORDS[found[1]]
            if names.others.get(key):
                stats["Another spelling with the same hash"] = sorted(names.others[key])
        elif kind == "blip_styles":
            stats["Name"] = "Not known: a key of the game's style table, a style or a modifier"
        entry["stats"] = stats
        if links:
            entry["links"] = links
        if name:
            prefix = "BLIP_MODIFIER_" if kind == "blip_modifiers" else "BLIP_STYLE_"
            entry["class"] = class_of(name, prefix, 0) if name.startswith(prefix) else "other"
        return entry

    style_entries = [style_entry(style_key, "blip_styles") for style_key in styles if style_key not in modifier_keys]
    modifier_entries = [style_entry(style_key, "blip_modifiers") for style_key in modifier_keys]
    for entries, prefix, smallest in ((style_entries, "BLIP_STYLE_", STYLE_CLASS_MIN), (modifier_entries, "BLIP_MODIFIER_", STYLE_CLASS_MIN)):
        counted = collections.Counter(entry.get("class") for entry in entries if entry.get("class"))
        for entry in entries:
            if entry.get("class") and counted[entry["class"]] < smallest:
                entry["class"] = "other"
    by_name = lambda entry: (entry["name"] is None, entry["name"] or "", entry["hash"])  # noqa: E731
    style_entries.sort(key=by_name)
    modifier_entries.sort(key=by_name)

    def colour_entry(key, uses=True):
        name = name_of(colour_names, key)
        sets = data["colours"][key]
        entry = {"name": name, "hash": hex32(key), "swatch": sets[0]}
        stats = {"RGBA": rgba_words(sets[0]), "Hex": "#" + sets[0].upper()}
        stats["The other three sets"] = ["#" + colour_set.upper() for colour_set in sets[1:]]
        links = {}
        users = colour_uses.get(key, [])
        if uses:
            entry["class"] = "used by blips" if users else "other colours"
            if users:
                stats["Styles and modifiers with it"] = [slug(names, style_key) for style_key in users]
                links["Styles and modifiers with it"] = [link_to(style_kind(style_key), names, style_key) for style_key in users]
        if name:
            found = colour_names.get(key)
            stats["Name from"] = EVIDENCE_WORDS[found[1]]
            if colour_names.others.get(key):
                stats["Another spelling with the same hash"] = sorted(colour_names.others[key])
        entry["stats"] = stats
        if links:
            entry["links"] = links
        return entry

    colour_entries = sorted((colour_entry(colour_key) for colour_key in data["colours"]), key=by_name)
    marker_colours = []
    for key in MARKER_SCRIPT_COLOURS:
        entry = colour_entry(key, uses=False)
        entry["stats"]["Colour table entry"] = slug(colour_names, key)
        entry.setdefault("links", {})["Colour table entry"] = link_to("blip_colors", colour_names, key)
        marker_colours.append(entry)
    marker_colours.sort(key=by_name)

    models = {model_key(model): model for model in MARKER_MODELS}
    marker_entries = []
    for key, model in data["marker_types"]:
        name = next((f"MARKERTYPE_{shape}" for shape in ("CYLINDER", "RING", "ARROW") if joaat(f"markertype_{shape}") == key), None)
        model_name = models.get(model)
        stats = {"Model": model_name or f"0x{model:016X}", "Model key": f"0x{model:016X}"}
        if model_name:
            stats["Shape"] = model_name.split("_")[-2]
        stats["Used by the game's scripts"] = "Yes" if key in MARKER_SCRIPT_TYPES else "No"
        if name:
            stats["Name from"] = EVIDENCE_WORDS[WORD_SEARCH]
        entry = {"name": name, "hash": hex32(key), "stats": stats}
        if model_name:
            entry["links"] = {"Model": f"objects?q={model_name}"}
        marker_entries.append(entry)
    marker_entries.sort(key=by_name)

    lists = {
        "blip_icons": icon_entries,
        "blip_styles": style_entries,
        "blip_modifiers": modifier_entries,
        "blip_colors": colour_entries,
        "marker_types": marker_entries,
        "marker_colors": marker_colours,
    }
    report = {
        "icons_in_table": len(data["icons"]),
        "textures": len(data["textures"]),
        "textures_not_in_table": len({joaat(texture) for texture in data["textures"]} - set(data["icons"])),
        "parented_modifiers": sorted(name_of(names, key) for key in modifier_keys if parent.get(key)),
        "collisions": {hex32(key): sorted(colliding) for key, colliding in {**names.others, **colour_names.others}.items()},
    }
    return lists, report


def describe(lists, report):
    def named(kind):
        return sum(1 for e in lists[kind] if e["name"])

    def pictured(kind):
        return sum(1 for e in lists[kind] if e.get("image"))

    icons = lists["blip_icons"]
    sources = {
        "blip_icons": (
            f"The game's blip icons (sprites): the {report['icons_in_table']} keys of its live icon table (read "
            f"from the memory of the running game) and the {report['textures']} textures of its `blips` texture "
            f"dictionary (textures.rpf); {report['textures_not_in_table']} of those textures are not in the icon "
            "table. hash = the icon key, the 32-bit JOAAT of the texture's name: SET_BLIP_SPRITE(blip, hash, true) "
            f"takes it. {named('blip_icons')} have a name (the texture's, or one the game holds as text), "
            f"{len(icons) - named('blip_icons')} are known by their key only. Pictures: the textures themselves "
            f"(64 × 64 and a few 128 × 128, BC7 in the console's tiled layout), decoded to lossless WebP: "
            f"{pictured('blip_icons')} entries, an animated or static variant showing its base texture (image_via)."
        ),
        "blip_styles": (
            "The game's blip styles: every key of its live style table (1,101 keys, read from the memory of the "
            "running game) that is not a named modifier. hash = the style key, the 32-bit JOAAT of the name: "
            "BLIP_ADD_FOR_COORDS, BLIP_ADD_FOR_ENTITY, BLIP_ADD_FOR_RADIUS, _BLIP_ADD_FOR_STYLE and _BLIP_SET_STYLE "
            "take it. Each with its parent, its icon and colours (its own, or its parent's: Icon from, Colour from) "
            "and its overlays (a small icon with a colour on top). Picture: its icon's texture. Names: a name the "
            "game holds as text, or a word search whose hash is a key of the table; the rest are known by their "
            "key only and may be styles or modifiers."
        ),
        "blip_modifiers": (
            "The game's blip modifiers: the BLIP_MODIFIER_ keys of the same style table, entries without a parent "
            "that change a blip they are added to (hidden, flashing, half alpha, an overlay, a colour). "
            "BLIP_ADD_MODIFIER(blip, hash) and BLIP_REMOVE_MODIFIER take the hash, the 32-bit JOAAT of the name. "
            "Names from a word search over the game's own words, kept when the hash is a key of the table. With "
            "the colour and overlays each one carries; what the others do is said by their names only."
        ),
        "blip_colors": (
            "The game's named colours: every entry of its colour table (data/ui/loose/main_colortable), a 32-bit "
            "key and four RGBA colours. The first is the colour (a live blip showed it); the other three are the "
            "alternatives the game keeps beside it (assumed: its colour-blind settings). Blip styles and modifiers "
            "name their colour by this key, and so do markers. Names: the game's own text, or a word search whose "
            "hash is a key of the table; the RGBA agrees with each name."
        ),
        "marker_types": (
            "The game's three marker types: the keys of data/effects/markers, each with the model it draws "
            "(prop_am_ic_cr_*: cylinder, ring, arrow, by the table's own link from type to model). The names are "
            "proven by their hashes. A marker is made by _CREATE_MARKER from a structure (type key, position, "
            "colour key, rotation in radians, scale, a float 1.0), which a script cannot build."
        ),
        "marker_colors": (
            "The colours the game's own scripts give markers: keys of the same colour table as the blip colours."
        ),
    }
    counts = {kind: len(lists[kind]) for kind in LISTS} | {f"{kind}_named": named(kind) for kind in LISTS}
    return sources, counts


def cmd_build(args):
    data = load(args)
    lists, report = build(data)
    sources, counts = describe(lists, report)
    staging = {"sources": sources, "counts": counts, **lists}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(staging, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    for kind in LISTS:
        entries = lists[kind]
        print(f"{kind}: {len(entries)} ({counts[kind + '_named']} named, {sum(1 for e in entries if e.get('image'))} with a picture)")
    if report["parented_modifiers"]:
        print(f"  modifiers with a parent: {report['parented_modifiers']}")
    if report["collisions"]:
        print(f"  keys with a second name: {report['collisions']}")
    print(f"wrote {args.out}")


def picture_path(image, catalog_dir, target_dir):
    """A staging picture's path (relative to the catalog folder) as seen from target_dir."""
    if catalog_dir is None or target_dir is None:
        return image
    full = Path(catalog_dir, image).resolve()
    try:
        return Path(os.path.relpath(full, Path(target_dir).resolve())).as_posix()
    except ValueError:  # another drive
        return full.as_posix()


def merge(staging, catalog, catalog_dir=None, target_dir=None):
    """catalog.json with the staging lists in: each list, and its `sources` and `counts`
    entries, added or replaced; nothing else touched."""
    merged = dict(catalog)
    for kind in LISTS:
        if kind not in staging:
            continue
        entries = [dict(e) for e in staging[kind]]
        for e in entries:
            if e.get("image"):
                e["image"] = picture_path(e["image"], catalog_dir, target_dir)
        merged[kind] = entries
        merged.setdefault("sources", {})
        merged["sources"][kind] = staging["sources"][kind]
        merged.setdefault("counts", {})
        for key in (kind, f"{kind}_named"):
            if key in staging["counts"]:
                merged["counts"][key] = staging["counts"][key]
    return merged


def cmd_merge(args):
    staging = json.loads(args.staging.read_text(encoding="utf-8"))
    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    merged = merge(staging, catalog, args.catalog_dir, args.catalog.parent)
    args.catalog.write_text(json.dumps(merged, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"merged {', '.join(list_name for list_name in LISTS if list_name in staging)} into {args.catalog}")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    build_parser = commands.add_parser("build")
    build_parser.add_argument("--catalog-dir", type=Path, default=CATALOG)
    build_parser.add_argument("--findings", type=Path, default=FINDINGS)
    build_parser.add_argument("--names", type=Path, default=NAMES)
    build_parser.add_argument("--found", type=Path, default=FOUND)
    build_parser.add_argument("--out", type=Path)
    merge_parser = commands.add_parser("merge")
    merge_parser.add_argument("staging", type=Path)
    merge_parser.add_argument("catalog", type=Path)
    merge_parser.add_argument("--catalog-dir", type=Path, default=CATALOG, help="the folder the staging pictures are relative to")
    args = parser.parse_args(argv)
    if args.command == "build":
        args.out = args.out or args.catalog_dir / "staging" / "blips-markers.json"
        cmd_build(args)
    else:
        cmd_merge(args)


if __name__ == "__main__":
    main(sys.argv[1:])
