#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Put the game's styles (hair, facial hair, eyebrows, make-up, their colours, and tattoos) into
the local catalog.json as `styles`.

    python -I scripts/catalog-styles.py <catalog.json> --items <items.tsv> [--names <names.tsv>]
        [--texts <texts.tsv>] [--dry-run]

<catalog.json>: the local catalog, its peds already given their wardrobes
(scripts/catalog-wardrobes.py): every piece of a street person's kit file, with its category.
--items: the item database of the running game (a TSV with `key` and `category_hash`, read from
its memory), as scripts/catalog-clothing.py reads it.
--names: names known for items (a TSV with a `name` column): an item whose key is the JOAAT of a
name gets that name.
--texts: the game's own words for styles (a TSV with `key`, `text` and, where there is one,
`detail`): a style whose key is listed gets the text as its display name and the detail in its
stats.

A style is an item of a style category: its key is what goes into a skin's `pieces`. The styles
are the items of the item database in those categories and the pieces of the peds' wardrobes in
them that the database does not hold (street people's styles, in the game's kit store only while
a person who wears them is loaded). Piercings, grills and nails stay in `clothing`.

An entry: `name` (the name where one is known, else null: its page's address is its hash),
`hash` (the item key, 0x + 8 hex), `display_name` (the game's text where one is known, else
`Unnamed <category> 0x…`, a label, not the game's), `class` (Hair, Hair colours, Facial hair,
Facial hair colours, Eyebrows, Eyebrow colours, Make-up, Tattoos), `stats` with Category (the
word where the category is the JOAAT of a known word, else 0x + 8 hex), CategoryHash, for a
tattoo its Zone (from the category's word; Unknown where the category has no known word) and
Detail where the texts give one; `peds` (the peds whose wardrobes hold it, story protagonists
first, then by name, at most PEDS_LISTED) and `peds_count`; `source` (`item-database` or
`ped-kits`). Ordered by class, then category, then key. Writes catalog.json in place (keep a
copy), with `sources.styles`, `counts.styles` and `counts.styles_tattoos`. Standard library only.
"""

import argparse
import collections
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import joaat  # noqa: E402


PEDS_LISTED = 10  # the peds a style's page names; the rest are counted
STORY_CLASS = "Story protagonists"
TATTOOS = "Tattoos"
UNKNOWN_ZONE = "Unknown"
FROM_ITEMS = "item-database"
FROM_KITS = "ped-kits"

# The style categories by their word: (word, class, zone for a tattoo).
STYLE_WORDS = (
    ("hair", "Hair", None),
    ("haircolor", "Hair colours", None),
    ("beard", "Facial hair", None),
    ("mustache", "Facial hair", None),
    ("beardcolor", "Facial hair colours", None),
    ("mustachecolor", "Facial hair colours", None),
    ("brows", "Eyebrows", None),
    ("makeupbrows", "Eyebrows", None),
    ("browscolor", "Eyebrow colours", None),
    ("makeuplipstick", "Make-up", None),
    ("makeupeyeliner", "Make-up", None),
    ("makeupeyeshadow", "Make-up", None),
    ("makeupblush", "Make-up", None),
    ("tattooface", TATTOOS, "Head"),
    ("tattooforehead", TATTOOS, "Head"),
    ("tattoofaceforehead", TATTOOS, "Head"),
    ("tattoofacechin", TATTOOS, "Head"),
    ("tattoofacebrowlt", TATTOOS, "Head"),
    ("tattoocollarfull", TATTOOS, "Neck"),
    ("tattoonecklt", TATTOOS, "Neck"),
    ("tattooneckrt", TATTOOS, "Neck"),
    ("tattoochestlt", TATTOOS, "Chest"),
    ("tattoochestrt", TATTOOS, "Chest"),
    ("tattoochestfull", TATTOOS, "Chest"),
    ("tattoostomach", TATTOOS, "Chest"),
    ("tattoobackfull", TATTOOS, "Back"),
    ("tattooribslt", TATTOOS, "Sides"),
    ("tattooribsrt", TATTOOS, "Sides"),
    ("tattootorsort", TATTOOS, "Sides"),
    ("tattoohiplt", TATTOOS, "Sides"),
    ("tattooarmsleevelt", TATTOOS, "Left arm"),
    ("tattooarmshoulderlt", TATTOOS, "Left arm"),
    ("tattooarmsleevert", TATTOOS, "Right arm"),
    ("tattooarmshoulderrt", TATTOOS, "Right arm"),
    ("tattoohandlt", TATTOOS, "Left hand"),
    ("tattoohandfingerslt", TATTOOS, "Left hand"),
    ("tattoowristlt", TATTOOS, "Left hand"),
    ("tattoohandrt", TATTOOS, "Right hand"),
    ("tattoohandfingersrt", TATTOOS, "Right hand"),
    ("tattoowristrt", TATTOOS, "Right hand"),
    ("tattoolegsleevelt", TATTOOS, "Left leg"),
    ("tattoofeetlt", TATTOOS, "Left leg"),
    ("tattoolegsleevert", TATTOOS, "Right leg"),
)
# Tattoo categories whose word is not known: the game gives each a tattoo's body position, but no
# spelling of tattoo + a body part hashes to them. Shown by hash, their zone Unknown.
UNSPELLED_TATTOO_CATEGORIES = (
    0x12926679, 0xD24982FD, 0x13090C0C, 0x980C20E1, 0x0C401BC2, 0x0D9B4BC4, 0x413DA039, 0x509345D4,
    0xD37F7931,
)
CLASS_ORDER = ("Hair", "Hair colours", "Facial hair", "Facial hair colours", "Eyebrows", "Eyebrow colours", "Make-up", TATTOOS)


def categories():
    """{category hash: (category word or 0x…, class, zone or None)}."""
    known = {joaat(word): (word, item_class, zone) for word, item_class, zone in STYLE_WORDS}
    for category in UNSPELLED_TATTOO_CATEGORIES:
        known[category] = (f"0x{category:08X}", TATTOOS, UNKNOWN_ZONE)
    return known


def read_tsv(path, column):
    with open(path, encoding="utf-8") as handle:
        header = handle.readline().rstrip("\r\n").split("\t")
        if column not in header:
            sys.exit(f"{path}: no `{column}` column")
        for line in handle:
            if line.strip():
                yield dict(zip(header, line.rstrip("\r\n").split("\t")))


def read_items(path):
    """{item key: category hash} of the item database."""
    return {int(row["key"], 16): int(row["category_hash"], 16) for row in read_tsv(path, "key")}


def read_texts(path):
    """{item key: (text, detail or None)}."""
    return {int(row["key"], 16): (row["text"], row.get("detail") or None) for row in read_tsv(path, "key")}


def category_hash(text):
    """A wardrobe piece's category: its word, or 0x + 8 hex."""
    return int(text, 16) if text.startswith("0x") else joaat(text)


def wardrobe_owners(peds, known):
    """{item key: (category hash, [peds])} of the wardrobe pieces in a style category."""
    owners = {}
    for ped in peds:
        for piece in (ped.get("wardrobe") or {}).get("pieces", []):
            category = category_hash(piece[1])
            if category in known:
                owners.setdefault(int(piece[0], 16), (category, []))[1].append(ped)
    return owners


def ped_slug(ped):
    return ped["name"] or ped["hash"]


def ped_order(ped):
    return (ped.get("class") != STORY_CLASS, ped["name"] is None, ped_slug(ped))


def entry(key, category, known, peds, source, name=None, text=None):
    word, item_class, zone = known[category]
    stats = {"Category": word, "CategoryHash": f"0x{category:08X}"}
    if zone:
        stats["Zone"] = zone
    if text and text[1]:
        stats["Detail"] = text[1]
    held = sorted({ped_slug(ped): ped for ped in peds}.values(), key=ped_order)
    record = {
        "name": name,
        "hash": f"0x{key:08X}",
        "display_name": text[0] if text else f"Unnamed {word if not word.startswith('0x') else 'tattoo'} 0x{key:08X}",
        "class": item_class,
        "stats": stats,
        "source": source,
    }
    if held:
        record["peds"] = [ped_slug(ped) for ped in held[:PEDS_LISTED]]
        record["peds_count"] = len(held)
    return record


def build(items, peds, names=(), texts=None):
    """The styles list, in order, and a report."""
    known = categories()
    texts = texts or {}
    by_hash = {joaat(name.strip().lower()): name.strip().lower() for name in names}
    owners = wardrobe_owners(peds, known)
    found = {key: (category, FROM_ITEMS) for key, category in items.items() if category in known}
    for key, (category, _) in owners.items():
        found.setdefault(key, (category, FROM_KITS))
    entries = [
        entry(key, category, known, owners.get(key, (None, []))[1], source, by_hash.get(key), texts.get(key))
        for key, (category, source) in found.items()
    ]
    entries.sort(key=lambda style: (CLASS_ORDER.index(style["class"]), style["stats"]["Category"], style["hash"]))
    report = {
        "from_items": sum(1 for _, source in found.values() if source == FROM_ITEMS),
        "from_kits": sum(1 for _, source in found.values() if source == FROM_KITS),
        "by_class": collections.Counter(style["class"] for style in entries),
        "by_zone": collections.Counter(style["stats"]["Zone"] for style in entries if "Zone" in style["stats"]),
        "named": sum(1 for style in entries if style["name"]),
        "texts": sum(1 for style in entries if int(style["hash"], 16) in texts),
    }
    return entries, report


def source_text(report):
    return (
        "styles: the items of the game's item database (read from the memory of the running game) "
        "in the style categories: hair, hair colours, beards, moustaches and their colours, eyebrows "
        "and their colours, make-up, and tattoos, one category a body zone; and the pieces of the peds' "
        f"wardrobes in those categories that the database does not hold ({report['from_kits']}: street "
        "people's styles, in the game's kit store only while a person who wears them is loaded). "
        "hash = the item key, what a skin's pieces take. A category is shown by its word where its hash "
        "is the JOAAT of a known word, else by its hash; a tattoo's Zone comes from its category's word "
        "(Unknown for the categories with no known word). display_name is a label (Unnamed <category> "
        "0x...), not the game's, where no text of the game's is known. peds: the peds whose wardrobes "
        "hold the style. Piercings, grills and nails are in clothing."
    )


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("catalog", type=Path)
    parser.add_argument("--items", required=True)
    parser.add_argument("--names")
    parser.add_argument("--texts")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)

    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    names = [row["name"] for row in read_tsv(args.names, "name")] if args.names else ()
    texts = read_texts(args.texts) if args.texts else None
    styles, report = build(read_items(args.items), catalog.get("peds", []), names, texts)
    tattoos = report["by_class"][TATTOOS]
    print(f"styles: {len(styles)}: {report['from_items']} from the item database, {report['from_kits']} "
          f"from the peds' wardrobes only; {report['named']} named, {report['texts']} with the game's text")
    print("  by class: " + ", ".join(f"{name} {report['by_class'][name]}" for name in CLASS_ORDER))
    print(f"  tattoos by zone ({tattoos}): " + ", ".join(f"{zone} {count}" for zone, count in report["by_zone"].most_common()))
    if args.dry_run:
        return

    catalog["styles"] = styles
    catalog.setdefault("counts", {})["styles"] = len(styles)
    catalog["counts"]["styles_tattoos"] = tattoos
    catalog.setdefault("sources", {})["styles"] = source_text(report)
    args.catalog.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"wrote {args.catalog}")


if __name__ == "__main__":
    main(sys.argv[1:])
