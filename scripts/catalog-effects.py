#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Build the catalog's particle effects, explosions, ammunition and ped flags, and merge them
into a catalog.json.

    python -I scripts/catalog-effects.py rows <rows.tsv> [--entries <file>] [--census <file>]
    node scripts/catalog-resource-bytes.mjs --game <folder> --reader <folder> --rows <rows.tsv> --out <resources>
    python -I scripts/catalog-effects.py build <resources> <staging.json> [--entries <file>] [--census <file>]
        [--schema <file>] [--flag-uses <file>]
    python -I scripts/catalog-effects.py merge <staging.json> <catalog.json>

`rows` lists the game resources to decode, `build` reads them and writes the staging file, `merge`
puts its lists, `sources` and `counts` into catalog.json, sets each weapon's ammunition, and leaves
everything else as it is. The decoded resources are game data and stay out of the repository.

  particles    every effect of the game's effect assets (.zpt). Its name is in the resource beside
               its hash, and both agree. Whether it loops is the effect's own loop count: -1
               without end, 0 once, n that many times more; the count was found by the effects whose
               behaviour was seen in the game.
  explosions   the game's explosion types: their numbers and names from its reflection data, their
               radius, damage and switches from its explosion definitions.
  ammo         the game's kinds of ammunition, the weapons whose own files name them, and what
               they fire.
  ped_flags    the config and reset flags of a ped, with how often the game's own scripts use one.

A name is certain when its hash is the one in the game's data. `name_source` `concluded` marks one
where only a word list's spelling fits the hash. A number with no name has a title that says so.
Standard library only.
"""

import argparse
import collections
import csv
import gzip
import json
import re
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import hex32, joaat  # noqa: E402

RESEARCH = Path(r"C:\Project Americas")
ENTRIES = RESEARCH / "asset-research/archive_entries.tsv.gz"
CENSUS = RESEARCH / "asset-research/typed_item_census.jsonl"
SCHEMA = RESEARCH / "native-research/schema-names.tsv"
# Spellings a word list found for a hash by chance: nothing like the names around them.
CHANCE_NAMES = {"AFCowardly", "HCLate", "BeenTasksPcf", "BUSHESConnecting"}
FLAG_USES = RESEARCH / "native-research/ped-config-flags.tsv"

EFFECT_ASSET_TYPE = "zpt"
BOTH_HASHES = "both-hashes-match"
EXPLOSIONS_ROW = ("data.rpf", 0, 378, "636b295b3a5ea33b", "explosions")

# An effect asset's resource: where its pointers count from, its dictionary of effects, and the
# fields of the dictionary and of an effect.
POINTER_BASE = 0x50000000
EFFECTS_POINTER = 0x28
DICTIONARY_KEYS = 0x20
DICTIONARY_COUNT = 0x28
DICTIONARY_VALUES = 0x30
EFFECT_NAME = 0x20
EFFECT_LOOPS = 0x50
LOOPS_FOREVER = -1

# A metadata resource (PSIN): block headers of a type hash and a size until the mark, then the
# blocks, each on a 16-byte line.
BLOCK_FILL = 0xAAAAAAAAAAAAAAAA
BLOCK_LINE = 16
EXPLOSION_TYPE_HASH = 0x977D9A7F
EXPLOSION_SIZE = 0xC0
EXPLOSION_ENUM = "0x8AE262D6"
# The fields of an explosion a page shows: its label, offset and struct code ("?" for a switch).
EXPLOSION_FIELDS = (
    ("Radius (m)", 36, "f"),
    ("Damage at the centre", 4, "f"),
    ("Damage at the edge", 8, "f"),
    ("Force", 56, "f"),
    ("Camera shake", 112, "f"),
    ("Damages while it lasts", 133, "?"),
    ("Damages vehicles", 141, "?"),
    ("Damages objects", 142, "?"),
    ("Affects only the living", 144, "?"),
    ("Goes through walls", 146, "?"),
    ("Not a crime", 156, "?"),
)
NO_EXPLOSION = "EXP_TAG_DONTCARE"

AMMO_KIND = "_0x3DB24E84"
VEHICLE_WEAPON = "vehicle_"
PROJECTILE_KINDS = ("_0x755DE7DA", "_0x8619C195")
# The fields of what a kind of ammunition fires, from its hash in the record on.
PROJECTILE_FIELDS = (("Pellets a shot", 68, "i"), ("Penetration", 32, "f"), ("Launch speed", 112, "f"))
PROJECTILE_EXPLOSION = 164

RESET_FLAG = "Reset flag"
FLAG_LISTS = (("0x8FBDF0C8", "Config flag"), ("0x298BB421", RESET_FLAG))
RESET_FLAGS_UNUSED = "No native of this build is known to take a reset flag, so a script cannot set one."
CONCLUDED = "concluded"


def read_tsv(path):
    with open(path, encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle, delimiter="\t", quoting=csv.QUOTE_NONE))


def read_census(path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def effect_assets(path):
    """The effect assets of the archive index whose name both hashes prove."""
    with gzip.open(path, "rt", encoding="utf-8", newline="") as handle:
        rows = csv.DictReader(handle, delimiter="\t", quoting=csv.QUOTE_NONE)
        return [row for row in rows if row["type"] == EFFECT_ASSET_TYPE and row["evidence"] == BOTH_HASHES]


def weapon_file(evidence):
    """The name a weapon resource has in the folder of decoded ones."""
    return f"weapons_{evidence['archive_start']}_{evidence['row']}"


def resource_rows(assets, census):
    """rows.tsv's lines: every resource `build` reads."""
    rows = {(row["archive"], int(row["archive_start"]), int(row["row"]), row["key"], row["name"]) for row in assets}
    rows.add(EXPLOSIONS_ROW)
    for record in census:
        if record["domain"] in ("ammo", "weapon_info"):
            at = record["evidence"]
            rows.add((at["archive"], at["archive_start"], at["row"], at["file_key"], weapon_file(at)))
    return sorted(rows)


def text_at(data, offset):
    """The text a pointer field of a resource names, or nothing."""
    start = struct.unpack_from("<Q", data, offset)[0] - POINTER_BASE
    if not 0 < start < len(data):
        return ""
    return data[start : data.index(b"\0", start)].decode("ascii", "replace")


def effects_of(data):
    """(name, loops) of each effect of an effect asset; a name that is not its hash's is an error."""
    at = struct.unpack_from("<Q", data, EFFECTS_POINTER)[0] - POINTER_BASE
    count = struct.unpack_from("<H", data, at + DICTIONARY_COUNT)[0]
    keys = struct.unpack_from("<Q", data, at + DICTIONARY_KEYS)[0] - POINTER_BASE
    values = struct.unpack_from("<Q", data, at + DICTIONARY_VALUES)[0] - POINTER_BASE
    effects = []
    for index in range(count):
        key = struct.unpack_from("<I", data, keys + 4 * index)[0]
        effect = struct.unpack_from("<Q", data, values + 8 * index)[0] - POINTER_BASE
        name = text_at(data, effect + EFFECT_NAME)
        if joaat(name) != key:
            raise ValueError(f"{name} is not {hex32(key)}")
        effects.append((name, struct.unpack_from("<i", data, effect + EFFECT_LOOPS)[0]))
    return effects


def words(name):
    """A name as words: `EXP_TAG_BZGAS` without its prefix → Bzgas, `CanFlyThruWindscreen` → Can fly thru windscreen."""
    spaced = re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", " ", name.replace("_", " "))
    kept = [word if len(word) > 1 and word.isupper() and " " in spaced and not name.isupper() else word.lower() for word in spaced.split()]
    text = " ".join(kept)
    return text[:1].upper() + text[1:]


def loop_words(loops):
    if loops == LOOPS_FOREVER:
        return "Yes, until it is stopped"
    return "No, it plays once" if loops == 0 else f"No, it plays {loops + 1} times"


def particle_entries(by_asset):
    """An entry per effect name: its first asset is its class, all of them in its data."""
    assets, loops = collections.defaultdict(list), {}
    for asset in sorted(by_asset):
        for name, count in by_asset[asset]:
            assets[name].append(asset)
            loops.setdefault(name, count)
    entries = []
    for name in sorted(assets, key=lambda name: (assets[name][0], name)):
        entry = {"name": name, "hash": hex32(joaat(name)), "class": assets[name][0], "display_name": words(name), "display_name_source": "words"}
        entry["stats"] = {"Asset": assets[name], "Loops": loop_words(loops[name])}
        entry["looped"] = loops[name] == LOOPS_FOREVER
        if len(assets[name]) > 1:
            entry["fits"] = assets[name]
        entries.append(entry)
    return entries


def read_enum(rows, hash_):
    """(value, name, sure, name hash) of a list of the game's reflection data, by value."""
    found = {}
    for row in rows:
        if row["kind"] != "enum_value" or row["owner_hash"] != hash_:
            continue
        spellings = [word for word in re.split(r"[|,; ]+", row["candidate_spellings"]) if word]
        name, sure = row["resolved_name"], True
        if not name and len(spellings) == 1 and spellings[0] not in CHANCE_NAMES:
            name, sure = spellings[0], False
        found.setdefault(int(row["field_offset_or_enum_value"], 0), (name, sure, row["schema_hash"]))
    return [(value, *found[value]) for value in sorted(found)]


def numbered(value, name, sure, hash_, prefix):
    """The start of an entry that goes by its number; the title begins with the number, so a search finds it."""
    label = words(re.sub(prefix, "", name)) if name else "meaning not known yet"
    entry = {"name": name or None, "hash": hash_, "display_name": f"{value}: {label}", "display_name_source": "words" if name else "number"}
    if name and not sure:
        entry["display_name"] += " (concluded)"
        entry["name_source"] = CONCLUDED
    return entry


def blocks_of(data):
    """{type hash: (start, size)} of a metadata resource's blocks."""
    headers, at = [], 8
    while struct.unpack_from("<Q", data, at + 8)[0] == BLOCK_FILL:
        headers.append(struct.unpack_from("<II", data, at))
        at += BLOCK_LINE
    at += 8
    blocks = {}
    for type_hash, size in headers:
        blocks[type_hash] = (at, size)
        at = -(-(at + size) // BLOCK_LINE) * BLOCK_LINE
    return blocks


def field(data, offset, code):
    value = struct.unpack_from("<" + code, data, offset)[0]
    if code == "?":
        return "Yes" if value else "No"
    return float(f"{value:.4g}") if code == "f" else value


def explosion_entries(data, types):
    start, size = blocks_of(data)[EXPLOSION_TYPE_HASH]
    records = {}
    for at in range(start, start + size, EXPLOSION_SIZE):
        records[struct.unpack_from("<i", data, at)[0]] = {label: field(data, at + offset, code) for label, offset, code in EXPLOSION_FIELDS}
    entries = []
    for value, name, sure, hash_ in types:
        if value in records:
            entries.append({**numbered(value, name, sure, hash_, "^EXP_TAG_"), "stats": {"Number": value, **records[value]}})
    return entries


def fired(data, at, explosions):
    """What a projectile's record says of it."""
    stats = {label: field(data, at + offset, code) for label, offset, code in PROJECTILE_FIELDS}
    if stats["Launch speed"] == 0:
        del stats["Launch speed"]
    explosion = explosions.get(struct.unpack_from("<i", data, at + PROJECTILE_EXPLOSION)[0])
    if explosion and explosion["name"] != NO_EXPLOSION:
        stats["Explodes as"] = explosion["display_name"]
        stats["link"] = f"explosions/{explosion['name'] or explosion['hash']}"
    return stats


def weapon_ammo(census, read):
    """{weapon: [(ammunition's hash, its projectile's hash)]}: the pairs in each weapon's own file."""
    ammo = {int(r["hash"], 16) for r in census if r["domain"] == "ammo" and r["type"] == AMMO_KIND}
    projectiles = {int(r["hash"], 16) for r in census if r["domain"] == "ammo" and r["type"] in PROJECTILE_KINDS}
    pairs = {}
    for record in census:
        if record["domain"] != "weapon_info" or not record["name"]:
            continue
        data = read(weapon_file(record["evidence"]))
        numbers = struct.unpack_from(f"<{len(data) // 4}I", data)
        found = [pair for pair in zip(numbers, numbers[1:]) if pair[0] in ammo and pair[1] in projectiles]
        if found:
            pairs[record["name"]] = list(dict.fromkeys(found))
    return pairs


def default_spec(weapon):
    """The weapon spec a script gives a weapon by: weapon_pistol_micro → weaponspec_pistol_micro_default."""
    return weapon.replace("weapon_", "weaponspec_", 1) + "_default"


def ammo_entries(census, read, pairs, explosions):
    records = {int(r["hash"], 16): r for r in census if r["domain"] == "ammo"}
    by_number = {entry["stats"]["Number"]: entry for entry in explosions}
    entries = []
    for hash_, record in records.items():
        if record["type"] != AMMO_KIND:
            continue
        weapons = sorted(weapon for weapon, found in pairs.items() if any(pair[0] == hash_ for pair in found))
        shots = list(dict.fromkeys(pair[1] for found in pairs.values() for pair in found if pair[0] == hash_))
        name = record["name"]
        entry = {"name": name, "hash": hex32(hash_), "display_name": words(name.removeprefix("ammo_")) if name else f"Unnamed ammunition {hex32(hash_)}"}
        entry["display_name_source"] = "words" if name else "description"
        entry["stats"], entry["links"] = {}, {}
        if weapons:
            entry["stats"]["Weapons"] = weapons
            entry["links"]["Weapons"] = [f"weapons/{weapon}" for weapon in weapons]
            entry["fits"] = [default_spec(weapon) for weapon in weapons]
        if shots:
            at = records[shots[0]]["evidence"]
            stats = fired(read(weapon_file(at)), at["offset"], by_number)
            link = stats.pop("link", None)
            entry["stats"].update(stats)
            if link:
                entry["links"]["Explodes as"] = link
        entries.append({key: value for key, value in entry.items() if value != {}})
    return sorted(entries, key=lambda entry: (entry["name"] is None, entry["name"] or entry["hash"]))


def flag_entries(schema, uses):
    entries = []
    for hash_, kind in FLAG_LISTS:
        for value, name, sure, name_hash in read_enum(schema, hash_):
            if value < 0:
                continue
            entry = numbered(value, name, sure, name_hash, "^P[CR]F_")
            entry["class"] = kind
            entry["stats"] = {"Number": value}
            if kind == RESET_FLAG:
                entry["no_use"] = RESET_FLAGS_UNUSED
            else:
                entry["stats"]["Uses in the game's own scripts"] = uses.get(value, 0)
            entries.append(entry)
    return entries


def read_flag_uses(path):
    """{flag: calls of the game's scripts that name it}, over every column that counts them."""
    uses = {}
    for row in read_tsv(path):
        number = next(int(row[key]) for key in ("flag", "flag_id", "value", "id") if row.get(key))
        uses[number] = sum(int(count) for key, count in row.items() if key.endswith(("_uses", "_sites", "_calls", "_count")) and count.isdigit())
    return uses


def describe(counts):
    return {
        "particles": f"The {counts['particles']:,} effects of the game's {counts['particles_assets']} effect assets, read from the assets: "
        "every name's JOAAT is the key its asset files it under. Whether one loops is its own loop count.",
        "explosions": "The game's explosion types: numbers and names from its reflection data, radius, damage and switches from its explosion definitions.",
        "ammo": "The game's kinds of ammunition from its weapon metadata, the weapons whose own files name them, and what they fire.",
        "ped_flags": "A ped's config flags and reset flags from the game's reflection data. A name is certain when its hash is the one in the data; "
        "one marked concluded only fits it.",
    }


def tally(entries):
    """(names that are certain, names that are concluded, numbers without a name)."""
    concluded = sum(entry.get("name_source") == CONCLUDED for entry in entries)
    named = sum(entry["name"] is not None for entry in entries)
    return named - concluded, concluded, len(entries) - named


def cmd_rows(args):
    rows = resource_rows(effect_assets(args.entries), read_census(args.census))
    args.rows.write_text("".join("\t".join(map(str, row)) + "\n" for row in rows), encoding="utf-8", newline="\n")
    print(f"{len(rows)} resources")


def cmd_build(args):
    def read(name):
        return (args.resources / f"{name}.bin").read_bytes()

    schema, census = read_tsv(args.schema), read_census(args.census)
    by_asset = {row["name"]: effects_of(read(row["name"])) for row in effect_assets(args.entries)}
    explosions = explosion_entries(read("explosions"), read_enum(schema, EXPLOSION_ENUM))
    pairs = weapon_ammo(census, read)
    names = {int(r["hash"], 16): r["name"] or r["hash"] for r in census if r["domain"] == "ammo"}
    lists = {
        "particles": particle_entries(by_asset),
        "explosions": explosions,
        "ammo": ammo_entries(census, read, pairs, explosions),
        "ped_flags": flag_entries(schema, read_flag_uses(args.flag_uses)),
    }
    counts = {kind: len(entries) for kind, entries in lists.items()} | {"particles_assets": len(by_asset)}
    staging = {
        "lists": lists,
        "weapons": {weapon: list(dict.fromkeys(names[pair[0]] for pair in found)) for weapon, found in sorted(pairs.items())},
        "sources": describe(counts),
        "counts": counts,
    }
    args.staging.write_text(json.dumps(staging, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    for kind, entries in lists.items():
        print(f"{kind}: {len(entries)}, names certain/concluded/none: {tally(entries)}")
    print(f"weapons with ammunition: {len(pairs)}")


def merge(staging, catalog):
    """catalog.json with the staging file's lists, and each weapon's ammunition."""
    merged = {**catalog, **staging["lists"]}
    merged["sources"] = {**catalog.get("sources", {}), **staging["sources"]}
    merged["counts"] = {**catalog.get("counts", {}), **staging["counts"]}
    # Only specs that exist and that a player carries: the example gives one.
    specs = {spec["name"] for spec in catalog.get("weapon_specs", []) if spec["name"] and not spec["name"].startswith(VEHICLE_WEAPON)}
    merged["ammo"] = [{**entry, "fits": [spec for spec in entry.get("fits", []) if spec in specs]} for entry in staging["lists"]["ammo"]]
    weapons = []
    for weapon in catalog.get("weapons", []):
        kinds = staging["weapons"].get(weapon["name"])
        if kinds:
            weapon = {**weapon, "stats": {**weapon.get("stats", {}), "Ammunition": kinds}, "links": {**weapon.get("links", {}), "Ammunition": [f"ammo/{kind}" for kind in kinds]}}
        weapons.append(weapon)
    merged["weapons"] = weapons
    return merged


def cmd_merge(args):
    text = args.catalog.read_text(encoding="utf-8")
    merged = merge(json.loads(args.staging.read_text(encoding="utf-8")), json.loads(text))
    # As the file is written: one line for the local catalog, indented for the site's.
    style = {"separators": (",", ":")} if text.count("\n") <= 1 else {"indent": 1}
    args.catalog.write_text(json.dumps(merged, ensure_ascii=False, **style) + ("\n" if text.endswith("\n") else ""), encoding="utf-8", newline="\n")
    print(f"merged {', '.join(sorted(merged.keys() - {'game_build'}))[:200]}")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    rows_parser = commands.add_parser("rows")
    rows_parser.add_argument("rows", type=Path)
    build_parser = commands.add_parser("build")
    build_parser.add_argument("resources", type=Path)
    build_parser.add_argument("staging", type=Path)
    build_parser.add_argument("--schema", type=Path, default=SCHEMA)
    build_parser.add_argument("--flag-uses", type=Path, default=FLAG_USES)
    for command in (rows_parser, build_parser):
        command.add_argument("--entries", type=Path, default=ENTRIES)
        command.add_argument("--census", type=Path, default=CENSUS)
    merge_parser = commands.add_parser("merge")
    merge_parser.add_argument("staging", type=Path)
    merge_parser.add_argument("catalog", type=Path)
    args = parser.parse_args(argv)
    {"rows": cmd_rows, "build": cmd_build, "merge": cmd_merge}[args.command](args)


if __name__ == "__main__":
    main(sys.argv[1:])
