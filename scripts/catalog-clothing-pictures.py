#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Look for pictures of the catalog's clothing among the game's textures, by key.

    python -I scripts/catalog-clothing-pictures.py <catalog.json> <texture_entries.tsv.gz> [--record]

A one-off check, kept beside catalog-clothing.py. The game files textures under a 64-bit key,
MurmurHash3_x64_128 (seed 0, first half) of the lowercase texture name; that is how the weapon
icons and vehicle pictures were found. For every clothing entry this hashes a few spellings a
picture of it could have (the name, `grid_sml_l_<name>`, its type, its name without the
variant, and the like, plus every category's own words) and looks each key up in every texture
pool listed in <texture_entries.tsv.gz> (tab-separated with a header: pool, row, asset_key,
…, width, height).

Prints the hits, by pool and by spelling. With --record and no hit for any entry, the result
is added to the catalog's `sources.clothing`, so the next one does not look again; hits are
not written (a picture needs decoding first, with the same tool as the other catalog pictures).
Standard library only.
"""

import argparse
import collections
import gzip
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import model_key  # noqa: E402


PREFIXES = ("", "grid_sml_l_", "grid_sml_", "grid_l_", "icon_", "ui_", "thumb_", "wardrobe_")
SUFFIXES = ("", "_icon", "_thumb", "_ui")
HITS_SHOWN = 40  # the found pictures the report prints one by one


def spellings(entry):
    """(form, text) pairs a picture of the entry could be named by."""
    name = entry["name"]
    stats = entry.get("stats", {})
    bases = {"name": name, "name in upper case": name.upper()}
    parts = name.split("_")
    if stats.get("Variant"):
        bases["name without the variant"] = name[: -len(stats["Variant"]) - len("_")]
    if stats.get("Model") and stats.get("Variant"):
        bases["name without model and variant"] = name[: -len(stats["Model"]) - len(stats["Variant"]) - len("__")]
    if len(parts) > 2:
        bases["name without its prefix"] = "_".join(parts[1:])
    if stats.get("Type"):
        bases["type"] = stats["Type"]
        bases["garment_<type>"] = f"garment_{stats['Type']}"
    if stats.get("Category"):
        bases["category"] = stats["Category"]
    for form, base in bases.items():
        for prefix in PREFIXES:
            for suffix in SUFFIXES:
                yield (f"{prefix}<{form}>{suffix}", f"{prefix}{base}{suffix}")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("catalog", type=Path)
    parser.add_argument("textures")
    parser.add_argument("--record", action="store_true")
    args = parser.parse_args(argv)

    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    clothing = catalog.get("clothing") or sys.exit("no clothing in the catalog: run catalog-clothing.py first")

    pools = {}
    with gzip.open(args.textures, "rt", encoding="utf-8") as handle:
        header = handle.readline().rstrip("\n").split("\t")
        at_pool, at_key = header.index("pool"), header.index("asset_key")
        for line in handle:
            cells = line.rstrip("\n").split("\t")
            pools.setdefault(int(cells[at_key], 16), []).append((cells[at_pool], cells))
    print(f"{len(pools)} texture keys in {len({picture for pool in pools.values() for picture, _ in pool})} pools")

    tried, hits = set(), []
    per_entry = collections.Counter()
    # An entry known by its key only has no name to spell.
    named = [entry for entry in clothing if entry.get("name")]
    for entry in named:
        for form, text in spellings(entry):
            if not text.isascii():
                continue
            key = model_key(text)
            if key in pools:
                hits.append((entry["name"], form, text, key, pools[key]))
                per_entry[entry["name"]] += 1
            tried.add(text.lower())
    print(f"{len(tried)} spellings tried for {len(clothing)} entries; {len(hits)} hits, "
          f"{len(per_entry)} entries with one")
    by_pool = collections.Counter(pool for *_, found in hits for pool, _ in found)
    by_form = collections.Counter(form for _, form, *_ in hits)
    for pool, count in by_pool.most_common():
        print(f"  pool {pool}: {count}")
    for form, count in by_form.most_common():
        print(f"  spelling {form}: {count}")
    for name, form, text, key, found in hits[:HITS_SHOWN]:
        size = ", ".join(f"{cells[header.index('width')]}x{cells[header.index('height')]}" for _, cells in found)
        print(f"  {name}: {text} = {key:016x} ({size})")

    if args.record and not hits:
        note = (f" pictures: none. {len(tried)} spellings of the {len(clothing)} names (the name, "
                "grid_sml_l_<name>, the type, the name without the variant…) hashed as texture keys "
                f"matched none of the {len(pools)} keys in the game's texture pools.")
        sources = catalog.setdefault("sources", {})
        sources["clothing"] = sources.get("clothing", "").split(" pictures: ")[0] + note
        args.catalog.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
        print(f"recorded in {args.catalog}")


if __name__ == "__main__":
    main(sys.argv[1:])
