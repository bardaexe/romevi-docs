#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Build the catalog's weapon attachments, and merge them into the local catalog.json.

    python -I scripts/catalog-weapon-attachments.py build --parts <folder> [--out <staging.json>]
    python -I scripts/catalog-weapon-attachments.py merge <staging.json> <catalog.json>

`build` reads the tables catalog-parts-from-dump.py wrote (weapon-attachments.tsv) and writes
the staging file (default: <parts>/weapon-attachments.json):

  weapon_attachments   every weapon attachment the game holds (3,338 in build 1.0.2.1): parts
                       (`weaponmod_*`), decorations (`weapondeco_*`: tints, finishes, patterns,
                       skins) and kits (`weaponkit_*`). hash = the JOAAT of the name, the key
                       the weapon object natives take. class = the slot's word; `fits` the weapon
                       specs whose list has it; `contents` a kit's items.
  fields.weapon_specs  per weapon spec name, `attachments`: {slot word: [names]}, the items its
                       list has.

`merge` puts the list into catalog.json, replacing a list of the same name and its `sources` and
`counts` entries, sets `attachments` on the weapon specs the staging file names (and removes it
from the others), and leaves everything else as it is. Keep a copy first.

Names are the game's: every one is checked against its hash. Display names are not published:
the game's text tables were not searched for the attachments' labels. Standard library only.
"""

import argparse
import collections
import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import hex32, joaat  # noqa: E402


KIND = "weapon_attachments"
SLOT_PREFIX = "weaponmodslot_"
KINDS = ("part", "decoration", "kit")  # what catalog-parts-from-dump.py writes as an item's kind


def read_tsv(path):
    with open(path, encoding="utf-8") as handle:
        return list(csv.DictReader(handle, delimiter="\t"))


def words(text):
    return (text or "").split()


def slot_word(row):
    """The slot's word (`muzzle` of `weaponmodslot_muzzle`), or `slot 0x…` for an unnamed one."""
    name = row["slot_name"]
    return name[len(SLOT_PREFIX) :] if name.startswith(SLOT_PREFIX) else f"slot {row['slot']}"


def entry_of(row):
    name, key = row["name"], int(row["hash"], 16)
    if joaat(name) != key:
        raise ValueError(f"{name} is not the name of {hex32(key)}")
    entry = {
        "name": name,
        "hash": hex32(key),
        "class": slot_word(row),
        "stats": {"Kind": row["kind"] if row["kind"] in KINDS else "other", "Slot": row["slot_name"] or row["slot"], "SlotHash": row["slot"]},
    }
    if words(row["fits_specs"]):
        entry["fits"] = words(row["fits_specs"])
    if words(row["kit_items"]):
        entry["contents"] = words(row["kit_items"])
    return entry


def spec_attachments(entries):
    """{spec name: {slot word: [names]}}, the items each spec's list has, by slot."""
    by_spec = collections.defaultdict(lambda: collections.defaultdict(list))
    for entry in entries:
        for spec in entry.get("fits", []):
            by_spec[spec][entry["class"]].append(entry["name"])
    return {spec: {slot: sorted(names) for slot, names in sorted(slots.items())} for spec, slots in by_spec.items()}


def build(rows):
    entries = sorted((entry_of(row) for row in rows), key=lambda entry: entry["name"])
    kinds = collections.Counter(entry["stats"]["Kind"] for entry in entries)
    fitted = sum(1 for entry in entries if "fits" in entry)
    kits = sum(1 for entry in entries if "contents" in entry)
    slots = len({entry["class"] for entry in entries})
    sources = {
        KIND: (
            f"The game's weapon attachments: every record of its weapon attachment registry ({len(entries):,}, read from the "
            f"memory of the running game): {kinds['part']:,} parts (weaponmod_), {kinds['decoration']:,} decorations "
            f"(weapondeco_: tints, finishes, patterns and one-off skins) and {kinds['kit']:,} kits (weaponkit_), in "
            f"{slots} slots. hash = the 32-bit JOAAT of the name: the key the weapon object natives take "
            "(_ADD_WEAPON_OBJECT_COMPONENTS, _REMOVE_WEAPON_OBJECT_COMPONENT, _IS_WEAPON_MOD_ON_WEAPON_OBJECT). "
            "Names from the game's name table; slot names (class) from a word search: weaponmodslot_ and words of the "
            f"items in the slot, kept when the hash is the slot's key. fits = the weapon specs whose list of usable "
            f"items has it ({fitted:,} items); the others are in no spec's list and may fit through a group the data "
            f"names by hash only. contents = a kit's items, from the preset the kit names ({kits} kits). What a part "
            "changes (recoil, magazine and so on) is not read; display names are not published."
        )
    }
    counts = {KIND: len(entries), f"{KIND}_named": len(entries)}
    return {"sources": sources, "counts": counts, KIND: entries, "fields": {"weapon_specs": {"attachments": spec_attachments(entries)}}}


def merge(staging, catalog):
    """catalog.json with the staging list and fields in; nothing else touched."""
    merged = dict(catalog)
    merged[KIND] = [dict(entry) for entry in staging[KIND]]
    merged["sources"] = {**catalog.get("sources", {}), KIND: staging["sources"][KIND]}
    merged["counts"] = {**catalog.get("counts", {}), **staging["counts"]}
    for kind, fields in staging.get("fields", {}).items():
        entries = []
        for entry in catalog.get(kind, []):
            entry = dict(entry)
            for field, values in fields.items():
                entry.pop(field, None)
                if entry.get("name") in values:
                    entry[field] = values[entry["name"]]
            entries.append(entry)
        merged[kind] = entries
    return merged


def cmd_build(args):
    staging = build(read_tsv(args.parts / "weapon-attachments.tsv"))
    out = args.out or args.parts / "weapon-attachments.json"
    out.write_text(json.dumps(staging, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"{KIND}: {staging['counts'][KIND]}; weapon specs with attachments: {len(staging['fields']['weapon_specs']['attachments'])}")
    print(f"wrote {out}")


def cmd_merge(args):
    staging = json.loads(args.staging.read_text(encoding="utf-8"))
    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    args.catalog.write_text(json.dumps(merge(staging, catalog), ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"merged {KIND} into {args.catalog}")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    build_parser = commands.add_parser("build")
    build_parser.add_argument("--parts", type=Path, required=True, help="the folder catalog-parts-from-dump.py wrote")
    build_parser.add_argument("--out", type=Path)
    merge_parser = commands.add_parser("merge")
    merge_parser.add_argument("staging", type=Path)
    merge_parser.add_argument("catalog", type=Path)
    args = parser.parse_args(argv)
    (cmd_build if args.command == "build" else cmd_merge)(args)


if __name__ == "__main__":
    main(sys.argv[1:])
