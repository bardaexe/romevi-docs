#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Write the wardrobe table romevi-server answers its `Wardrobe` functions from.

    python -I scripts/catalog-wardrobe-table.py <catalog.json> --out <wardrobes.txt>

<catalog.json>: the local catalog, after scripts/catalog-wardrobes.py and scripts/catalog-styles.py
have run: `peds[].wardrobe` (each model's pieces and outfits), `styles` and `clothing`.

The table holds keys and category words only: no names of garments, no labels. Text, tab
separated, numbers in hex without `0x`, `#` comments, six sections in this order:

    [categories]  category  word-or--  group  zone-or--  flags-or--   (e every body, s several)
    [pieces]      piece  category-index  flags-or--                   (d of the item database)
    [wardrobes]   piece indexes as ranges: 1a-2f,31,40-44             (a wardrobe's id is its line)
    [models]      model(16 hex)  wardrobe-id  h-or--                  (h a person)
    [variants]    model(16 hex)  position:key,key  position:key ...   (a piece's other colours)
    [outfits]     model(16 hex)  name(8 hex)  p-or--  positions  colours-or--

Categories are in listing order: by group (GROUPS), then by word, then by hash. Pieces are in
listing order: those with a known name by name, then by key. A wardrobe lists a model's own
pieces (every item its kit file holds) in that order; an outfit's positions point into that
list, in the game's order, each piece once, at most SKIN_PIECES. A model's variants are the colour
keys (the kit files' states) its wardrobe holds a piece in besides the normal one (`base`), by the
piece's position in the model's wardrobe, keys in order. An outfit's colours are
`position:index` pairs: the piece at that position of the outfit (first colour it wears the piece
in) wears the variant at that index of the piece's list.

The rules written here, so the server holds none of them: a category of styles (`e`) is one of
the catalog's `styles` categories or a piercing, grill or nail category (EVERY_BODY_WORDS,
EVERY_BODY_PREFIXES); its pieces are listed for every model that is a person (a model whose own
wardrobe holds a piece of a PERSON_CATEGORIES category; `h` on its line). A person wears several pieces of a
tattoo category at once (`s`). The pieces section holds every wardrobe's pieces, every style and
the item database's pieces of the every-body categories. Prints the counts, the largest outfit,
the models with outfits that are not people, and the byte count. Standard library only.
"""

import argparse
import collections
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import joaat  # noqa: E402


# A kit file's category for an item it does not know the category of: the styles' or the item
# database's category stands in.
UNKNOWN_CATEGORY = 0
SKIN_PIECES = 64  # the most pieces a skin holds (romevi_session::Look::check)
NO_VALUE = "-"
TATTOOS = "Tattoos"  # the styles class of tattoos
OUTFIT_HASH, OUTFIT_PICKED, OUTFIT_PIECES = 0, 2, 5  # fields of a wardrobe's outfit row
PIECE_KEY, PIECE_CATEGORY, PIECE_STATE = 0, 1, 3  # fields of a wardrobe's piece row
# The groups a category belongs to, in listing order.
GROUPS = ("face", "hair", "makeup", "tattoo", "clothing", "jewellery", "other")
# The categories whose piece makes a model a person, by hash: eyelashes, and a body category
# known by hash only that every person's wardrobe holds and no animal's does (measured on the
# catalog: `heads` is in 80 animals' wardrobes and missing from 64 people's).
PERSON_CATEGORIES = (joaat("lashes"), 0x44925BFD)
# Categories of styles beyond the catalog's `styles` kind: piercings, grills and nails.
EVERY_BODY_WORDS = ("teethaccs", "fingernails", "toenails")
EVERY_BODY_PREFIXES = ("piercing",)
# The group of a category by its word (a styles category not listed here is a tattoo's when its
# class is Tattoos, else hair's or make-up's by its class).
FACE_WORDS = ("heads", "eyes", "teeth", "lashes", "tongue", "scmouth")
HAIR_WORDS = ("hair", "haircolor", "beard", "mustache", "beardcolor", "mustachecolor", "brows", "browscolor", "bodyhair")
MAKEUP_WORDS = ("fingernails", "toenails")
JEWELLERY_WORDS = ("necklaces", "rings", "bracelets", "braceletleft", "watches", "teethaccs")
JEWELLERY_PREFIXES = ("piercing",)
MAKEUP_PREFIX = "makeup"
CLOTHING_EXTRA_WORDS = ("vests", "webbing", "costume")


def hex32(text):
    return int(text, 16)


def category_hash(field):
    """A category as the catalog writes it (a word, or 0x + 8 hex) -> its hash."""
    return int(field, 16) if field.startswith("0x") else joaat(field)


def known_words(catalog):
    """{hash: word} of every category word the catalog uses."""
    words = set()
    for ped in catalog.get("peds", []):
        for piece in (ped.get("wardrobe") or {}).get("pieces", []):
            if not piece[PIECE_CATEGORY].startswith("0x"):
                words.add(piece[PIECE_CATEGORY])
    for entry in catalog.get("styles", []) + catalog.get("clothing", []):
        word = entry.get("stats", {}).get("Category")
        if word and not word.startswith("0x"):
            words.add(word)
    return {joaat(word): word for word in words}


def every_body_word(word):
    return word in EVERY_BODY_WORDS or word.startswith(EVERY_BODY_PREFIXES)


def group_of(word, style_class, clothing_words):
    """A category's group, from its word and its styles class (None when not a style)."""
    if style_class == TATTOOS:
        return "tattoo"
    if word is None:
        return "other"
    if word in FACE_WORDS:
        return "face"
    if word in HAIR_WORDS:
        return "hair"
    if word.startswith(MAKEUP_PREFIX) or word in MAKEUP_WORDS:
        return "makeup"
    if word in JEWELLERY_WORDS or word.startswith(JEWELLERY_PREFIXES):
        return "jewellery"
    if word in clothing_words or word in CLOTHING_EXTRA_WORDS:
        return "clothing"
    return "other"


def gather(catalog):
    """The pieces with their category, name and flags, and the models' wardrobes."""
    words = known_words(catalog)
    style_class = {}  # category -> styles class
    zones = {}  # category -> a tattoo's zone
    pieces = {}  # key -> [category, name, of the item database]
    for style in catalog.get("styles", []):
        category = hex32(style["stats"]["CategoryHash"])
        style_class[category] = style["class"]
        if style["class"] == TATTOOS:
            zones[category] = style["stats"].get("Zone")
        pieces[hex32(style["hash"])] = [category, style.get("name"), style.get("source") == "item-database"]
    clothing_words = set()
    database = {}  # key -> (category, name) of the item database's garments
    for garment in catalog.get("clothing", []):
        if garment.get("costume"):
            continue
        word = garment["stats"]["Category"]
        clothing_words.add(word)
        database[hex32(garment["hash"])] = (category_hash(word), garment.get("name"))
    every_body = {category for category in style_class}
    every_body |= {category for category, word in words.items() if every_body_word(word)}
    models = {}
    for ped in catalog.get("peds", []):
        wardrobe = ped.get("wardrobe")
        if not wardrobe:
            continue
        model = int(ped["hash"], 16)
        if model in models:
            sys.exit(f"{ped['hash']}: two peds have this model key")
        own = {}
        states = collections.defaultdict(set)  # key -> its colours besides the normal one
        for piece in wardrobe["pieces"]:
            key, category = hex32(piece[PIECE_KEY]), category_hash(piece[PIECE_CATEGORY])
            if own.setdefault(key, category) != category:
                sys.exit(f"{piece[PIECE_KEY]}: two categories in {ped['name']}'s wardrobe")
            if state_of(piece) is not None:
                states[key].add(state_of(piece))
        outfits = []
        for outfit in wardrobe["outfits"]:
            worn = {}  # key -> the first colour the outfit wears it in (None: the normal one)
            for at in outfit[OUTFIT_PIECES]:
                worn.setdefault(hex32(wardrobe["pieces"][at][PIECE_KEY]), state_of(wardrobe["pieces"][at]))
            outfits.append((hex32(outfit[OUTFIT_HASH]), outfit[OUTFIT_PICKED] == 1, list(worn), worn))
        models[model] = (own, outfits, {key: sorted(keys) for key, keys in states.items()})
    for key, (category, name) in database.items():
        if key in pieces:
            pieces[key][2] = True
            pieces[key][1] = pieces[key][1] or name
        else:
            pieces[key] = [category, name, True]
    conflicts = 0
    for model, (own, _, _) in models.items():
        for key, category in own.items():
            known = pieces.get(key)
            if known is None:
                pieces[key] = [category, None, False]
            elif category == UNKNOWN_CATEGORY:
                own[key] = known[0]
            elif known[0] != category:
                conflicts += 1
                own[key] = known[0]
    # The item database's garments no wardrobe holds are listed only in the every-body categories.
    held = {key for own, _, _ in models.values() for key in own}
    for key in [key for key, piece in pieces.items() if key not in held and piece[0] not in every_body]:
        del pieces[key]
    return words, style_class, zones, clothing_words, every_body, pieces, models, conflicts


def state_of(piece):
    """A wardrobe piece row's colour key; None for the normal one."""
    return hex32(piece[PIECE_STATE]) if len(piece) > PIECE_STATE and piece[PIECE_STATE] else None


def category_rows(words, style_class, zones, clothing_words, every_body, pieces):
    """The categories in listing order: (hash, word, group, zone, flags)."""
    rows = []
    for category in {piece[0] for piece in pieces.values()}:
        word = words.get(category)
        group = group_of(word, style_class.get(category), clothing_words)
        flags = ("e" if category in every_body else "") + ("s" if group == "tattoo" else "")
        rows.append((category, word, group, zones.get(category), flags))
    rows.sort(key=lambda row: (GROUPS.index(row[2]), row[1] is None, row[1] or "", row[0]))
    return rows


def piece_order(pieces):
    """The piece keys in listing order: named by name, then the rest by key."""
    return sorted(pieces, key=lambda key: (pieces[key][1] is None, pieces[key][1] or "", key))


def ranges(indexes):
    """Sorted indexes -> `1a-2f,31,40-44`."""
    parts = []
    start = previous = None
    for index in indexes:
        if previous is not None and index == previous + 1:
            previous = index
            continue
        if start is not None:
            parts.append(f"{start:x}" if start == previous else f"{start:x}-{previous:x}")
        start = previous = index
    if start is not None:
        parts.append(f"{start:x}" if start == previous else f"{start:x}-{previous:x}")
    return ",".join(parts)


def build(catalog, build_label=""):
    """The table's text and a report."""
    words, style_class, zones, clothing_words, every_body, pieces, models, conflicts = gather(catalog)
    categories = category_rows(words, style_class, zones, clothing_words, every_body, pieces)
    category_index = {row[0]: index for index, row in enumerate(categories)}
    order = piece_order(pieces)
    piece_index = {key: index for index, key in enumerate(order)}
    lines = [
        "# ROME VI wardrobes: every ped model's pieces by category, and its outfits. Generated by",
        f"# romevi-docs scripts/catalog-wardrobe-table.py from the game catalog{build_label}: do not edit.",
        "[categories]",
    ]
    for category, word, group, zone, flags in categories:
        lines.append("\t".join((f"{category:08x}", word or NO_VALUE, group, zone or NO_VALUE, flags or NO_VALUE)))
    lines.append("[pieces]")
    for key in order:
        category, _, database = pieces[key]
        lines.append(f"{key:08x}\t{category_index[category]:x}\t{'d' if database else NO_VALUE}")
    wardrobe_ids = {}
    wardrobe_lines = []
    model_lines = []
    outfit_lines = []
    variant_lines = []
    report = collections.Counter()
    largest = (0, 0, 0)
    not_people = []
    for model in sorted(models):
        own, outfits, states = models[model]
        listed = sorted(piece_index[key] for key in own)
        text = ranges(listed)
        if text not in wardrobe_ids:
            wardrobe_ids[text] = len(wardrobe_lines)
            wardrobe_lines.append(text)
        person = any(category in PERSON_CATEGORIES for category in own.values())
        model_lines.append(f"{model:016x}\t{wardrobe_ids[text]:x}\t{'h' if person else NO_VALUE}")
        report["people"] += person
        position = {index: at for at, index in enumerate(listed)}
        coloured = sorted((position[piece_index[key]], keys) for key, keys in states.items())
        if coloured:
            entries = (f"{at:x}:" + ",".join(f"{key:08x}" for key in keys) for at, keys in coloured)
            variant_lines.append(f"{model:016x}\t" + "\t".join(entries))
            report["variants"] += len(coloured)
        for name, picked, keys, worn in outfits:
            largest = max(largest, (len(keys), model, name))
            keys = keys[:SKIN_PIECES]
            positions = ",".join(f"{position[piece_index[key]]:x}" for key in keys)
            colours = ",".join(
                f"{at:x}:{states[key].index(worn[key]):x}" for at, key in enumerate(keys) if worn[key] is not None
            )
            outfit_lines.append(
                f"{model:016x}\t{name:08x}\t{'p' if picked else NO_VALUE}\t{positions}\t{colours or NO_VALUE}"
            )
            report["outfit_colours"] += sum(1 for key in keys if worn[key] is not None)
        report["memberships"] += len(own)
        report["outfits"] += len(outfits)
        if outfits and not person:
            not_people.append(model)
    lines += ["[wardrobes]"] + wardrobe_lines + ["[models]"] + model_lines
    lines += ["[variants]"] + variant_lines + ["[outfits]"] + outfit_lines
    text = "\n".join(lines) + "\n"
    report.update(
        models=len(models),
        pieces=len(order),
        wardrobe_pieces=len({key for own, _, _ in models.values() for key in own}),
        wardrobes=len(wardrobe_lines),
        categories=len(categories),
        every_body=sum(1 for row in categories if "e" in row[4]),
        bytes=len(text.encode("utf-8")),
        conflicts=conflicts,
    )
    return text, report, largest, not_people


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("catalog", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args(argv)

    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    build_label = f" (game build {catalog['game_build'].split()[-1]})" if catalog.get("game_build") else ""
    text, report, largest, not_people = build(catalog, build_label)
    print(f"models {report['models']}, wardrobes {report['wardrobes']}, pieces {report['pieces']} "
          f"({report['wardrobe_pieces']} in wardrobes), memberships {report['memberships']}, "
          f"categories {report['categories']} ({report['every_body']} every body), outfits {report['outfits']}")
    print(f"pieces with other colours {report['variants']}, outfit pieces in another colour {report['outfit_colours']}")
    print(f"pieces whose wardrobe category differs from the item database's (the database's kept): {report['conflicts']}")
    print(f"largest outfit: {largest[0]} pieces (model 0x{largest[1]:016X}, outfit 0x{largest[2]:08X})")
    if largest[0] > SKIN_PIECES:
        print(f"  outfits over {SKIN_PIECES} pieces are cut to {SKIN_PIECES}")
    print(f"people {report['people']}; models with outfits that are not people: {len(not_people)}")
    args.out.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {args.out}: {report['bytes']} bytes")


if __name__ == "__main__":
    main(sys.argv[1:])
