#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Build the catalog's vehicle parts, merge them into the local catalog.json, and write the
upgrades table romevi-server ships.

    python -I scripts/catalog-vehicle-parts.py build --parts <folder> [--out <staging.json>]
    python -I scripts/catalog-vehicle-parts.py merge <staging.json> <catalog.json>
    python -I scripts/catalog-vehicle-parts.py upgrades --parts <folder> --out <vehicle-upgrades.tsv>

`build` reads the tables catalog-parts-from-dump.py wrote (vehicle-parts.tsv, vehicle-specs.tsv,
vehicle-spec-mods.tsv) and writes the staging file (default: <parts>/vehicle-parts.json):

  vehicle_parts     every part at least one vehicle's spec carries. hash = the part key, the JOAAT
                    of the part's name (without `vehiclemod_`, which names the shop item): what
                    vehicle:SetParts and VI_APPLY_VEHICLE_LOOK_RECIPE take. name null for a part
                    known by its key only (display_name `Unnamed <slot> part 0x…`). class = the
                    slot's name, or `slot 0x…`. stats: Slot, SlotHash, Item (the shop item),
                    Level (the five performance slots), Vehicles (how many models carry it).
                    fits = the models, when at most FITS_LISTED_MOST carry it.
  fields.vehicles   per model name: `upgrades` (the performance parts by slot, lowest first) and
                    `parts` ({slot: [names, or 0x keys]}: every part its specs carry).

`merge` puts the list into catalog.json, replacing a list of the same name and its `sources` and
`counts` entries, sets `upgrades` and `parts` on the vehicles the staging file names (and removes
them from the others), and leaves everything else as it is. Keep a copy first.

`upgrades` writes the table romevi-server reads for Vehicle.GetUpgrades: model, slot, family,
level, part, one row per performance part of a model (its specs merged), sorted.

Performance parts are recognised by their names (UPGRADE_RULES): five slots with numbered levels,
the highest number the strongest by the names (an in-game check still has to prove it). Standard
library only.
"""

import argparse
import collections
import csv
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import hex32, joaat  # noqa: E402


KIND = "vehicle_parts"
FITS_LISTED_MOST = 12
"""A part carried by more models than this lists none of them: its page says how many."""
ITEM_PREFIX = "vehiclemod_"

# The performance slots: (slot, pattern of a part's name, the group of the family (None: the
# slot is one list), the group of the level). The game's data has these five with levels.
UPGRADE_RULES = (
    ("engine", re.compile(r"^[a-z0-9]+_statmod_(?:engine|motor|mc_engine)(\d)$"), None, 1),
    ("transmission", re.compile(r"^cmn_statmod_transmission(\d)$"), None, 1),
    ("induction", re.compile(r"^cmn_statmod_induction_(turbo|supercharger)_(\d)$"), 1, 2),
    ("intakes", re.compile(r"^cmn_statmod_(intakes|airfilter)_0(\d)$"), 1, 2),
    ("brakes", re.compile(r"^cmn_statmod_brakes_upgrade_0(\d)$"), None, 1),
)
UPGRADE_SLOTS = tuple(slot for slot, *_ in UPGRADE_RULES)
FAMILY_SLOTS = {slot for slot, _, family_group, _ in UPGRADE_RULES if family_group}
"""The slots whose parts come in families (turbo or supercharger): {family: list} each."""


def read_tsv(path):
    with open(path, encoding="utf-8") as handle:
        return list(csv.DictReader(handle, delimiter="\t"))


def slot_label(part):
    return part["slot_name"] or f"slot {part['slot']}"


def upgrade_of(part):
    """(slot, family, level) of a performance part, or None. family is the slot for a slot of
    one list."""
    for slot, pattern, family_group, level_group in UPGRADE_RULES:
        match = pattern.match(part["name"] or "")
        if match and part["slot_name"] == slot:
            return slot, match.group(family_group) if family_group else slot, int(match.group(level_group))
    return None


def read_parts(folder):
    """(parts by key, {model: [part keys]}) of the tables, every name checked against its key."""
    parts = {}
    for row in read_tsv(folder / "vehicle-parts.tsv"):
        key = int(row["part_key"], 16)
        if row["name"] and joaat(row["name"]) != key:
            raise ValueError(f"{row['name']} is not the name of {hex32(key)}")
        parts[key] = row
    by_model = collections.defaultdict(dict)
    for row in read_tsv(folder / "vehicle-spec-mods.tsv"):
        if row["model"]:
            by_model[row["model"]][int(row["part_key"], 16)] = None
    return parts, {model: list(keys) for model, keys in by_model.items()}


def upgrade_rows(parts, by_model):
    """Sorted (model, slot, family, level, part name) of every model's performance parts."""
    rows = set()
    for model, keys in by_model.items():
        for key in keys:
            upgrade = upgrade_of(parts[key])
            if upgrade:
                rows.add((model, *upgrade, parts[key]["name"]))
    return sorted(rows, key=lambda row: (row[0].lower(), UPGRADE_SLOTS.index(row[1]), row[2], row[3], row[4]))


def upgrades_by_model(rows):
    """{model: upgrades}: a slot of one list is a list, a slot of families {family: list}."""
    result = collections.defaultdict(dict)
    for model, slot, family, level, name in rows:
        if slot not in FAMILY_SLOTS:
            result[model].setdefault(slot, []).append(name)
        else:
            result[model].setdefault(slot, {}).setdefault(family, []).append(name)
    return dict(result)


def part_entry(key, part, models):
    upgrade = upgrade_of(part)
    stats = {"Slot": slot_label(part), "SlotHash": part["slot"]}
    if part["item_name"]:
        stats["Item"] = part["item_name"]
    if upgrade:
        stats["Level"] = upgrade[2]
    stats["Vehicles"] = len(models)
    entry = {"name": part["name"] or None, "hash": hex32(key), "class": slot_label(part)}
    if not part["name"]:
        entry["display_name"] = f"Unnamed {slot_label(part)} part {hex32(key)}"
    entry["stats"] = stats
    if len(models) <= FITS_LISTED_MOST:
        entry["fits"] = sorted(models, key=str.lower)
    return entry


def build(parts, by_model):
    models_of = collections.defaultdict(list)
    for model, keys in by_model.items():
        for key in keys:
            models_of[key].append(model)
    entries = [part_entry(key, parts[key], models_of[key]) for key in sorted(models_of)]
    entries.sort(key=lambda entry: (entry["name"] is None, entry["name"] or "", entry["hash"]))
    vehicle_parts = {}
    for model, keys in by_model.items():
        slots = collections.defaultdict(list)
        for key in keys:
            slots[slot_label(parts[key])].append(parts[key]["name"] or hex32(key))
        vehicle_parts[model] = {slot: sorted(names) for slot, names in sorted(slots.items())}
    upgrades = upgrades_by_model(upgrade_rows(parts, by_model))
    named = sum(1 for entry in entries if entry["name"])
    slots = len({entry["class"] for entry in entries})
    sources = {
        KIND: (
            f"The game's vehicle parts: the {len(entries):,} parts at least one vehicle's spec carries, of the "
            f"{len(parts):,} records of its vehicle part registry (read from the memory of the running game), in "
            f"{slots} slots. hash = the part key, the 32-bit JOAAT of the part's own name: what vehicle:SetParts and "
            "VI_APPLY_VEHICLE_LOOK_RECIPE take; a vehiclemod_ name is the part's shop item (Item), not the part. "
            f"{named:,} have a name, from a hash match against the names the game holds (the shop item's name without "
            "vehiclemod_, or the name itself), a word search for <model>_<tail> over the tails of those names, and for "
            "cmn_statmod_<slot>_<word>_<n>; the others are known by their key and slot only. Slot names from a word "
            "search over the same names, kept when the hash is the slot's key. Level: the number in the name of a "
            "part of the five performance slots (engine, transmission, induction, intakes, brakes); higher is "
            "stronger by the names, not yet measured. Vehicles: how many models carry it, listed when few."
        )
    }
    counts = {KIND: len(entries), f"{KIND}_named": named}
    fields = {"vehicles": {"upgrades": upgrades, "parts": vehicle_parts}}
    return {"sources": sources, "counts": counts, KIND: entries, "fields": fields}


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


def write_upgrades(rows, out):
    with open(out, "w", encoding="utf-8", newline="\n") as handle:
        handle.write("model\tslot\tfamily\tlevel\tpart\n")
        for row in rows:
            handle.write("\t".join(str(value) for value in row) + "\n")


def cmd_build(args):
    staging = build(*read_parts(args.parts))
    out = args.out or args.parts / "vehicle-parts.json"
    out.write_text(json.dumps(staging, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"{KIND}: {staging['counts'][KIND]} ({staging['counts'][KIND + '_named']} named); vehicles with upgrades: {len(staging['fields']['vehicles']['upgrades'])}")
    print(f"wrote {out}")


def cmd_merge(args):
    staging = json.loads(args.staging.read_text(encoding="utf-8"))
    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    args.catalog.write_text(json.dumps(merge(staging, catalog), ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"merged {KIND} into {args.catalog}")


def cmd_upgrades(args):
    rows = upgrade_rows(*read_parts(args.parts))
    write_upgrades(rows, args.out)
    print(f"upgrades: {len(rows)} rows for {len({row[0] for row in rows})} models; wrote {args.out}")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    build_parser = commands.add_parser("build")
    build_parser.add_argument("--parts", type=Path, required=True, help="the folder catalog-parts-from-dump.py wrote")
    build_parser.add_argument("--out", type=Path)
    merge_parser = commands.add_parser("merge")
    merge_parser.add_argument("staging", type=Path)
    merge_parser.add_argument("catalog", type=Path)
    upgrades_parser = commands.add_parser("upgrades")
    upgrades_parser.add_argument("--parts", type=Path, required=True)
    upgrades_parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args(argv)
    {"build": cmd_build, "merge": cmd_merge, "upgrades": cmd_upgrades}[args.command](args)


if __name__ == "__main__":
    main(sys.argv[1:])
