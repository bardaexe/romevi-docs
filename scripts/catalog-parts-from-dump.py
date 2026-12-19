#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Weapon attachments and vehicle parts, read from a full memory dump of the running game.

    python -I scripts/catalog-parts-from-dump.py <game.dmp> --catalog <catalog.json> --out <folder>
        [--image-base 0x7FFF01C00000] [--name-table-group 0x100203890]

Reads the game's metadata registries (sorted tables of records the game builds at start) and its
name table, and writes tab-separated tables to --out (names, hashes and counts only; they stay
on the local machine, the catalog scripts read them):

  name-table.tsv                 every name of the game's name table: name, joaat
  weapon-attachments.tsv         every weapon attachment: name, hash, kind (part, decoration,
                                 kit), slot, slot_name, the weapon specs that list it, a kit's items
  weapon-spec-attachments.tsv    every weapon spec: name, hash, weapon, default kit, how many
                                 parts, decorations and kits it lists, its group hashes
  vehicle-parts.tsv              every vehicle part: key, proven name and how it was found, slot,
                                 slot_name, its shop item's name, how many vehicle specs carry it
  vehicle-specs.tsv              every vehicle spec: key, item name, model key and name, counts
  vehicle-spec-mods.tsv          every part of every spec: spec, model, part key, own or from a set
  vehicle-modsets.tsv            every mod set: key, disabled by default, slots, parts
  vehicle-presets.tsv            every vehicle preset: key, item name, spec, model, parts

The registries are found from globals of the game image (their RVAs below, for build 1.0.2.1).
Each global points at a registry object whose offsets array lists its records; a record holds
its key and a pointer to its definition, whose fields are the game's reflected schemas
(CVehicleModData, CVehicleSpecData, CWeaponSpecData, the weapon mod data, the mod set). Weapon
presets (a kit's contents) are in no registry the image names: they are the objects of their
type found in the metadata allocation by the type's virtual table.

Names. A key gets a name only when the JOAAT of the name is the key; every rule below checks
it, and the tables are written only after an assertion over all of them.
  - Weapon attachments and specs: the name table holds them.
  - Slots: a run of one to four words of any name the game holds (or of a part's name), the same
    with an `s` added (`brakes` from `brake`), or a slot name found so far with its last word
    replaced by any word of those names (`respray_ext_doors` from `respray_ext_bonnet`); weapon
    slots with `weaponmodslot_` before it.
  - Vehicle parts, in this order: (item) the part's shop item `vehiclemod_<name>`, the part is
    <name>; (table) any name of the name table, with `vehiclemod_` dropped; (model) for a part a
    model's spec carries, `<model>_<tail>`, the tails taken from the part names found so far
    (after their model) and from every `vehiclemod_` name (without it, and without `cmn_` or
    `cmm_`); (level) `cmn_statmod_<slot>_<word>_<n>` for a part of a named slot, the words
    those of the name table, n from 1 to 9 written with one or two digits.
Vehicle model names come from the catalog's vehicles (their 64-bit model keys). Standard library
only. The minidump reader is the one of romevi-server's clothing-names tool, copied.
"""

import argparse
import collections
import json
import re
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import hex32, joaat  # noqa: E402


# --- Where the game keeps it (build 1.0.2.1, the Xbox build's dump) -------------------------

IMAGE_BASE_IN_DUMP = 0x7FFF01C00000
"""Where the game image is loaded in the dump; the RVAs below are the executable's."""
NAME_TABLE_GROUP = 0x100203890
"""A group of the game's name table in the dump (found by the clothing-names tool from names it
found as text); the whole table is walked from it."""
RECORD_BASE_GLOBAL = 0xAB83EC0
"""RVA of the pointer every registry's record offsets are added to."""
REGISTRY_VEHICLE_PARTS = 0xAB83EB8  # CVehicleModData: 52,783 in build 1.0.2.1
REGISTRY_VEHICLE_SPECS = 0xA922F20  # CVehicleSpecData: 367
REGISTRY_MOD_SETS = 0xA922F40  # the mod sets: 1,339
REGISTRY_VEHICLE_PRESETS = 0xA922F18  # what VI_SET_VEHICLE_LOOK_PRESET takes: 3,887
REGISTRY_WEAPON_ATTACHMENTS = 0xA922F88  # the weapon mod data: 3,338
REGISTRY_WEAPON_SPECS = 0xA922FC0  # CWeaponSpecData: 168
WEAPON_PRESET_TYPE = 0x63E9E20
"""RVA of the virtual table of a weapon preset definition (read from the definition a kit's
first feature names)."""

# A registry object and its records.
REGISTRY_COUNT = 0x14  # u32: how many records
REGISTRY_OFFSETS = 0x18  # u64: the array of u32 record offsets
RECORD_DEFINITION = 0x10  # u64: the record's definition
RECORD_KEY = 0x20  # u32: the record's key
RECORD_SIZE = 0x28
# A list inside a definition: u32 count, u32 capacity, u64 pointer to u32 keys.
LIST_SIZE = 0x10
LIST_MOST = 100_000  # a larger count is not a list (a field read wrong)

# Definitions: the field offsets of the game's reflected schemas.
PART_SLOT, PART_ITEM, PART_SIZE = 0xC, 0x10, 0x48
SPEC_ITEM, SPEC_MODEL, SPEC_OWN_PARTS, SPEC_MOD_SETS, SPEC_DISABLED_SLOTS, SPEC_SIZE = 0x14, 0x18, 0x28, 0x38, 0x90, 0xD0
SET_DISABLED, SET_SLOTS, SET_PARTS, SET_SIZE = 0xD, 0x10, 0x20, 0x48
PRESET_ITEM, PRESET_SPEC, PRESET_PARTS, PRESET_SIZE = 0xC, 0x10, 0x20, 0x40
ATTACHMENT_SLOT, ATTACHMENT_FEATURES, ATTACHMENT_SIZE = 0xC, 0x30, 0x40
WEAPON_SPEC_WEAPON, WEAPON_SPEC_KIT, WEAPON_SPEC_USABLE, WEAPON_SPEC_GROUPS, WEAPON_SPEC_SIZE = 0xC, 0x14, 0x50, 0x60, 0x90
WEAPON_PRESET_KEY, WEAPON_PRESET_SPEC, WEAPON_PRESET_ITEMS, WEAPON_PRESET_SIZE = 0x8, 0x20, 0x28, 0x38

# --- Names ------------------------------------------------------------------------------------

PART_ITEM_PREFIX = "vehiclemod_"
SHARED_PART_PREFIXES = ("cmn_", "cmm_")
WEAPON_SLOT_PREFIX = "weaponmodslot_"
SLOT_WORDS_MOST = 4  # the longest run of words tried as a slot name
PLURAL = "s"  # added to a run of words: the game names some slots in the plural
LEVELS_SEARCHED = 9  # cmn_statmod_<slot>_<word>_<n>: n from 1 to this
NAME_ITEM, NAME_TABLE, NAME_MODEL, NAME_LEVEL = "item", "table", "model", "level"
KINDS = {"weaponmod_": "part", "weapondeco_": "decoration", "weaponkit_": "kit"}


# --- The minidump reader (romevi-server tools/clothing-names/item-names-from-dump.py) ---------

SIGNATURE = 0x504D444D  # "MDMP"
MEMORY_LIST = 5
MEMORY64_LIST = 9
MEMORY_INFO_LIST = 16
GROUP_BYTES = 16 + 16 * 16
EMPTY_CONTROLS = (0x80, 0xFE, 0xFF)
STREAMS_MOST = 4096
MEMORY_INFO_ENTRY = 48


class DumpError(Exception):
    pass


Range = collections.namedtuple("Range", "address size rva")
Region = collections.namedtuple("Region", "base allocation_base size")


def _read_at(handle, offset, size):
    handle.seek(offset)
    data = handle.read(size)
    if len(data) != size:
        raise DumpError(f"the dump ends early ({size} bytes at {offset:#x} asked for)")
    return data


def read_directory(handle):
    """The dump's streams: {type: (size, rva)} (the first of each type)."""
    signature, _version, count, directory = struct.unpack_from("<IIII", _read_at(handle, 0, 16))
    if signature != SIGNATURE:
        raise DumpError("not a minidump (no MDMP signature)")
    if count > STREAMS_MOST:
        raise DumpError(f"implausible stream count {count}")
    streams = {}
    table = _read_at(handle, directory, 12 * count)
    for index in range(count):
        kind, size, rva = struct.unpack_from("<III", table, 12 * index)
        streams.setdefault(kind, (size, rva))
    return streams


def read_ranges(handle, streams):
    """The memory the dump holds."""
    ranges = []
    if MEMORY64_LIST in streams:
        _, rva = streams[MEMORY64_LIST]
        count, base_rva = struct.unpack("<QQ", _read_at(handle, rva, 16))
        table = _read_at(handle, rva + 16, 16 * count)
        offset = base_rva
        for index in range(count):
            address, size = struct.unpack_from("<QQ", table, 16 * index)
            ranges.append(Range(address, size, offset))
            offset += size
    elif MEMORY_LIST in streams:
        _, rva = streams[MEMORY_LIST]
        (count,) = struct.unpack("<I", _read_at(handle, rva, 4))
        table = _read_at(handle, rva + 4, 16 * count)
        for index in range(count):
            address, size, data_rva = struct.unpack_from("<QII", table, 16 * index)
            ranges.append(Range(address, size, data_rva))
    else:
        raise DumpError("the dump holds no memory (no Memory64List or MemoryList stream)")
    return [memory for memory in ranges if memory.size]


def read_regions(handle, streams):
    """The dump's memory info (allocation bases), when it has it."""
    if MEMORY_INFO_LIST not in streams:
        return []
    _, rva = streams[MEMORY_INFO_LIST]
    header_size, entry_size, count = struct.unpack("<IIQ", _read_at(handle, rva, 16))
    if entry_size < MEMORY_INFO_ENTRY:
        return []
    table = _read_at(handle, rva + header_size, entry_size * count)
    regions = []
    for index in range(count):
        base, allocation, _protect, _align, size = struct.unpack_from("<QQIIQ", table, entry_size * index)
        regions.append(Region(base, allocation, size))
    return sorted(regions, key=lambda region: region.base)


def _bisect(values, value):
    """The index of the last item <= value, or -1."""
    low, high = 0, len(values)
    while low < high:
        middle = (low + high) // 2
        if values[middle] <= value:
            low = middle + 1
        else:
            high = middle
    return low - 1


class Memory:
    """The dump's memory by virtual address, read piece by piece."""

    def __init__(self, handle, ranges, regions):
        self.handle = handle
        self.ranges = sorted(ranges, key=lambda memory: memory.address)
        self.starts = [memory.address for memory in self.ranges]
        self.regions = regions
        self.bases = [region.base for region in regions]
        self.extents = {}
        for region in regions:
            base = region.allocation_base or region.base
            low, high = self.extents.get(base, (base, base))
            self.extents[base] = (min(low, region.base), max(high, region.base + region.size))

    def read(self, address, size):
        """Up to `size` bytes at `address` (fewer at the end of its range), or None."""
        index = _bisect(self.starts, address)
        if index < 0:
            return None
        memory = self.ranges[index]
        if address >= memory.address + memory.size:
            return None
        self.handle.seek(memory.rva + address - memory.address)
        return self.handle.read(min(size, memory.address + memory.size - address))

    def text(self, address, most=256):
        data = self.read(address, most)
        return None if data is None else data.split(b"\0", 1)[0]

    def allocation(self, address):
        """[low, high) of the allocation holding `address`, from the memory info."""
        index = _bisect(self.bases, address)
        if index >= 0 and address < self.regions[index].base + self.regions[index].size:
            return self.extents[self.regions[index].allocation_base or self.regions[index].base]
        return None

    def chunks(self, low, high, size=64 << 20, overlap=8):
        """(address, bytes) over the dumped memory in [low, high), each chunk running `overlap`
        bytes into the next."""
        for memory in self.ranges:
            end = min(memory.address + memory.size, high)
            at = max(memory.address, low)
            while at < end:
                count = min(size, end - at)
                self.handle.seek(memory.rva + at - memory.address)
                yield at, self.handle.read(min(count + overlap, memory.address + memory.size - at))
                at += count


def group_slots(memory, at):
    """The full slots of the name table's group at `at`, as [(key, name bytes)], or None."""
    block = memory.read(at, GROUP_BYTES)
    if not block or len(block) < GROUP_BYTES:
        return None
    slots = []
    for index, control in enumerate(block[:16]):
        if control & 0x80:
            if control not in EMPTY_CONTROLS:
                return None
            continue
        key, pad, pointer = struct.unpack_from("<IIQ", block, 16 + 16 * index)
        if pad or key & 0x7F != control:
            return None
        name = memory.text(pointer)
        if name is None:
            return None
        # Path names (whose `\` the game hashes as `/`) and names that are not ASCII are not
        # checked; neither is a part or attachment name, and they are left out of the table.
        if name.isascii() and b"\\" not in name and joaat(name.decode("ascii")) != key:
            return None
        slots.append((key, name))
    return slots


def walk_table(memory, group):
    """Every (key, lower-case name) of the name table holding the group at `group`."""
    first = group
    while group_slots(memory, first - GROUP_BYTES) is not None:
        first -= GROUP_BYTES
    names, at = [], first
    while (found := group_slots(memory, at)) is not None:
        names.extend((key, raw.decode("latin-1").lower()) for key, raw in found)
        at += GROUP_BYTES
    return names


# --- Registries -------------------------------------------------------------------------------


class Game:
    """The dump's memory, read as the game's registries."""

    def __init__(self, memory, image_base):
        self.memory = memory
        self.image_base = image_base
        self.record_base = self.u64(image_base + RECORD_BASE_GLOBAL)

    def u32(self, address):
        data = self.memory.read(address, 4)
        return struct.unpack("<I", data)[0] if data and len(data) == 4 else None

    def u64(self, address):
        data = self.memory.read(address, 8)
        return struct.unpack("<Q", data)[0] if data and len(data) == 8 else None

    def keys(self, definition, offset):
        """The u32 keys of the list at `offset` of a definition (empty when none)."""
        count, _capacity, pointer = struct.unpack_from("<IIQ", definition, offset)
        if not count or not pointer or count > LIST_MOST:
            return ()
        data = self.memory.read(pointer, 4 * count)
        return struct.unpack(f"<{count}I", data) if data and len(data) == 4 * count else ()

    def registry(self, rva, size):
        """{key: definition bytes} of the registry at the global `rva`."""
        registry = self.u64(self.image_base + rva)
        if not registry:
            raise DumpError(f"no registry at RVA {rva:#x}")
        count = self.u32(registry + REGISTRY_COUNT)
        offsets = struct.unpack(f"<{count}I", self.memory.read(self.u64(registry + REGISTRY_OFFSETS), 4 * count))
        records = {}
        for offset in offsets:
            record = self.memory.read(self.record_base + offset, RECORD_SIZE)
            key = struct.unpack_from("<I", record, RECORD_KEY)[0]
            definition = self.memory.read(struct.unpack_from("<Q", record, RECORD_DEFINITION)[0], size)
            if definition is None or len(definition) < size:
                raise DumpError(f"record {hex32(key)} of the registry at RVA {rva:#x} has no definition in the dump")
            records[key] = definition
        return records

    def weapon_presets(self):
        """{preset key: (spec key, item keys)}: every weapon preset definition in the allocation
        the records live in, found by its type's virtual table."""
        table = struct.pack("<Q", self.image_base + WEAPON_PRESET_TYPE)
        presets = {}
        for at, data in self.memory.chunks(*self.memory.allocation(self.record_base)):
            found = data.find(table)
            while found != -1:
                if (at + found) % 8 == 0:
                    definition = self.memory.read(at + found, WEAPON_PRESET_SIZE)
                    key = struct.unpack_from("<I", definition, WEAPON_PRESET_KEY)[0]
                    spec = struct.unpack_from("<I", definition, WEAPON_PRESET_SPEC)[0]
                    presets[key] = (spec, self.keys(definition, WEAPON_PRESET_ITEMS))
                found = data.find(table, found + 1)
        return presets


def field(definition, offset, layout="<I"):
    return struct.unpack_from(layout, definition, offset)[0]


# --- Reading it -------------------------------------------------------------------------------


def read_weapons(game):
    attachments = {key: {"slot": field(record, ATTACHMENT_SLOT), "features": game.keys(record, ATTACHMENT_FEATURES)} for key, record in game.registry(REGISTRY_WEAPON_ATTACHMENTS, ATTACHMENT_SIZE).items()}
    specs = {
        key: {"weapon": field(record, WEAPON_SPEC_WEAPON), "kit": field(record, WEAPON_SPEC_KIT), "usable": game.keys(record, WEAPON_SPEC_USABLE), "groups": game.keys(record, WEAPON_SPEC_GROUPS)}
        for key, record in game.registry(REGISTRY_WEAPON_SPECS, WEAPON_SPEC_SIZE).items()
    }
    return attachments, specs, game.weapon_presets()


def read_vehicles(game):
    parts = {key: {"slot": field(record, PART_SLOT), "item": field(record, PART_ITEM)} for key, record in game.registry(REGISTRY_VEHICLE_PARTS, PART_SIZE).items()}
    sets = {key: {"disabled": record[SET_DISABLED], "slots": game.keys(record, SET_SLOTS), "parts": game.keys(record, SET_PARTS)} for key, record in game.registry(REGISTRY_MOD_SETS, SET_SIZE).items()}
    specs = {}
    for key, record in game.registry(REGISTRY_VEHICLE_SPECS, SPEC_SIZE).items():
        own = game.keys(record, SPEC_OWN_PARTS)
        spec_sets = game.keys(record, SPEC_MOD_SETS)
        carried = list(own) + [part for set_key in spec_sets if set_key in sets for part in sets[set_key]["parts"]]
        specs[key] = {
            "item": field(record, SPEC_ITEM),
            "model": field(record, SPEC_MODEL, "<Q"),
            "own": set(own),
            "sets": spec_sets,
            "disabled": game.keys(record, SPEC_DISABLED_SLOTS),
            "parts": [part for part in dict.fromkeys(carried) if part in parts],
        }
    presets = {key: {"item": field(record, PRESET_ITEM), "spec": field(record, PRESET_SPEC), "parts": game.keys(record, PRESET_PARTS)} for key, record in game.registry(REGISTRY_VEHICLE_PRESETS, PRESET_SIZE).items()}
    return parts, sets, specs, presets


# --- Naming it --------------------------------------------------------------------------------


def word_runs(name, most=SLOT_WORDS_MOST):
    """Every run of one to `most` consecutive `_` words of a name."""
    words = name.split("_")
    return {"_".join(words[start:end]) for start in range(len(words)) for end in range(start + 1, min(len(words), start + most) + 1)}


def vocabulary(names):
    """Every word of `names` made of letters."""
    return {word for name in names for word in name.split("_") if word.isalpha()}


def name_slots(slot_keys, names, prefix=""):
    """{slot key: name} for the slots whose key is the JOAAT of prefix + a slot name the rules of
    the module's docstring make from `names`."""
    wanted, found = set(slot_keys), {}

    def offer(candidate):
        key = joaat(prefix + candidate)
        if key in wanted and key not in found:
            found[key] = prefix + candidate

    for name in names:
        for run in word_runs(name):
            offer(run)
            offer(run + PLURAL)
    words = vocabulary(names)
    for slot in list(found.values()):
        stem = slot[len(prefix) :].rsplit("_", 1)[0]
        if stem != slot[len(prefix) :]:
            for word in words:
                offer(f"{stem}_{word}")
    return found


def name_parts(parts, specs, table, models):
    """{part key: (name, rule)}, by the rules of the module's docstring, in their order."""
    names = {}
    for key, part in parts.items():
        item = table.get(part["item"], "")
        if item.startswith(PART_ITEM_PREFIX) and joaat(item[len(PART_ITEM_PREFIX) :]) == key:
            names[key] = (item[len(PART_ITEM_PREFIX) :], NAME_ITEM)
    for name in table.values():
        bare = name[len(PART_ITEM_PREFIX) :] if name.startswith(PART_ITEM_PREFIX) else name
        key = joaat(bare)
        if key in parts and key not in names:
            names[key] = (bare, NAME_TABLE)

    model_names = sorted({name.lower() for name in models.values()}, key=len, reverse=True)
    tails = set()
    for name, _ in names.values():
        model = next((model for model in model_names if name.startswith(model + "_")), None)
        if model:
            tails.add(name[len(model) + 1 :])
    for name in table.values():
        if name.startswith(PART_ITEM_PREFIX):
            tail = name[len(PART_ITEM_PREFIX) :]
            tails.add(tail)
            tails.update(tail[len(prefix) :] for prefix in SHARED_PART_PREFIXES if tail.startswith(prefix))
    for spec in specs.values():
        model = models.get(spec["model"], "").lower()
        wanted = {part for part in spec["parts"] if part not in names}
        if not model or not wanted:
            continue
        for tail in tails:
            key = joaat(f"{model}_{tail}")
            if key in wanted:
                names[key] = (f"{model}_{tail}", NAME_MODEL)
    return names


def name_levels(parts, names, slot_names, words):
    """Adds `cmn_statmod_<slot>_<word>_<n>` names to `names`."""
    unnamed_by_slot = collections.defaultdict(set)
    for key, part in parts.items():
        if key not in names and part["slot"] in slot_names:
            unnamed_by_slot[part["slot"]].add(key)
    for slot, wanted in unnamed_by_slot.items():
        for word in words:
            for level in range(1, LEVELS_SEARCHED + 1):
                for number in (f"{level}", f"{level:02d}"):
                    name = f"cmn_statmod_{slot_names[slot]}_{word}_{number}"
                    if joaat(name) in wanted:
                        names[joaat(name)] = (name, NAME_LEVEL)


def check_names(*tables):
    """Every name of every table is the name of its key."""
    for table in tables:
        for key, name in table.items():
            name = name[0] if isinstance(name, tuple) else name
            if joaat(name) != key:
                raise AssertionError(f"{name} is not the name of {hex32(key)}")


# --- Writing it -------------------------------------------------------------------------------


def write_tsv(path, header, rows):
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write("\t".join(header) + "\n")
        for row in rows:
            handle.write("\t".join("" if value is None else str(value) for value in row) + "\n")


def kind_of(name):
    return next((kind for prefix, kind in KINDS.items() if name.startswith(prefix)), "")


def write_weapons(out, table, attachments, specs, presets, slot_names):
    fits = collections.defaultdict(list)
    for key in sorted(specs, key=lambda spec_key: table.get(spec_key, "")):
        for item in specs[key]["usable"]:
            fits[item].append(key)

    def named(key):
        return table.get(key) or hex32(key)

    def kit_items(attachment):
        features = attachment["features"]
        return " ".join(named(item) for item in presets[features[0]][1]) if features and features[0] in presets else ""

    rows = []
    for key in sorted(attachments, key=lambda attachment_key: table.get(attachment_key, "~")):
        attachment = attachments[key]
        name = table.get(key, "")
        rows.append([name, hex32(key), kind_of(name), hex32(attachment["slot"]), slot_names.get(attachment["slot"], ""), " ".join(named(spec) for spec in fits.get(key, [])), kit_items(attachment)])
    write_tsv(out / "weapon-attachments.tsv", ["name", "hash", "kind", "slot", "slot_name", "fits_specs", "kit_items"], rows)

    rows = []
    for key in sorted(specs, key=lambda spec_key: table.get(spec_key, "~")):
        spec = specs[key]
        kinds = collections.Counter(kind_of(table.get(item, "")) for item in spec["usable"])
        kit = named(spec["kit"]) if spec["kit"] else ""
        rows.append([table.get(key, ""), hex32(key), named(spec["weapon"]), kit, kinds["part"], kinds["decoration"], kinds["kit"], " ".join(hex32(group) for group in spec["groups"])])
    write_tsv(out / "weapon-spec-attachments.tsv", ["spec", "spec_hash", "weapon", "default_kit", "parts", "decorations", "kits", "groups"], rows)


def write_vehicles(out, table, vehicles, names, slot_names, models):
    parts, sets, specs, presets = vehicles
    carried = collections.Counter(part for spec in specs.values() for part in spec["parts"])

    def model_of(spec_key):
        return models.get(specs[spec_key]["model"], "") if spec_key in specs else ""

    write_tsv(
        out / "vehicle-parts.tsv",
        ["part_key", "name", "name_from", "slot", "slot_name", "item_name", "specs_with_it"],
        ([hex32(key), *names.get(key, ("", "")), hex32(part["slot"]), slot_names.get(part["slot"], ""), table.get(part["item"], ""), carried.get(key, 0)] for key, part in sorted(parts.items())),
    )
    write_tsv(
        out / "vehicle-specs.tsv",
        ["spec_key", "spec_item_name", "model_key", "model", "own_parts", "mod_sets", "parts", "slots", "disabled_slots"],
        (
            [hex32(key), table.get(spec["item"], ""), f"0x{spec['model']:016X}", model_of(key), len(spec["own"]), len(spec["sets"]), len(spec["parts"]), len({parts[part]["slot"] for part in spec["parts"]}), len(spec["disabled"])]
            for key, spec in sorted(specs.items())
        ),
    )
    write_tsv(
        out / "vehicle-spec-mods.tsv",
        ["spec_key", "model", "part_key", "from"],
        ([hex32(key), model_of(key), hex32(part), "own" if part in spec["own"] else "set"] for key, spec in sorted(specs.items()) for part in spec["parts"]),
    )
    write_tsv(out / "vehicle-modsets.tsv", ["set_key", "disabled_by_default", "slots", "parts"], ([hex32(key), entry["disabled"], " ".join(map(hex32, entry["slots"])), " ".join(map(hex32, entry["parts"]))] for key, entry in sorted(sets.items())))
    write_tsv(
        out / "vehicle-presets.tsv",
        ["preset_key", "preset_item_name", "spec_key", "model", "parts"],
        ([hex32(key), table.get(entry["item"], ""), hex32(entry["spec"]), model_of(entry["spec"]), " ".join(map(hex32, entry["parts"]))] for key, entry in sorted(presets.items())),
    )


def read_models(catalog_path):
    """{64-bit model key: name} of the catalog's vehicles."""
    catalog = json.loads(Path(catalog_path).read_text(encoding="utf-8"))
    return {int(vehicle["hash"], 16): vehicle["name"] for vehicle in catalog.get("vehicles", [])}


def run(args):
    models = read_models(args.catalog)
    args.out.mkdir(parents=True, exist_ok=True)
    with open(args.dump, "rb") as handle:
        streams = read_directory(handle)
        memory = Memory(handle, read_ranges(handle, streams), read_regions(handle, streams))
        pairs = walk_table(memory, args.name_table_group)
        if not pairs:
            raise DumpError(f"no name table group at {args.name_table_group:#x}")
        table = {key: name for key, name in pairs if name.isascii() and "\\" not in name}
        game = Game(memory, args.image_base)
        attachments, weapon_specs, presets = read_weapons(game)
        vehicles = read_vehicles(game)

    write_tsv(args.out / "name-table.tsv", ["name", "joaat"], ((name, hex32(key)) for key, name in sorted(table.items(), key=lambda pair: pair[1])))
    weapon_slots = name_slots({attachment["slot"] for attachment in attachments.values()}, list(table.values()), WEAPON_SLOT_PREFIX)
    parts, _, specs, _ = vehicles
    names = name_parts(parts, specs, table, models)
    vehicle_slots = name_slots({part["slot"] for part in parts.values()}, [*table.values(), *(name for name, _ in names.values())])
    name_levels(parts, names, vehicle_slots, vocabulary(table.values()))
    check_names(weapon_slots, vehicle_slots, names)
    write_weapons(args.out, table, attachments, weapon_specs, presets, weapon_slots)
    write_vehicles(args.out, table, vehicles, names, vehicle_slots, models)

    rules = collections.Counter(rule for _, rule in names.values())
    print(f"names: {len(table)}; weapon attachments: {len(attachments)} in {len({a['slot'] for a in attachments.values()})} slots ({len(weapon_slots)} named), "
          f"specs {len(weapon_specs)}, presets {len(presets)}")
    print(f"vehicle parts: {len(parts)} ({len(names)} named: {dict(rules)}), slots {len({p['slot'] for p in parts.values()})} ({len(vehicle_slots)} named), specs {len(specs)}")
    print(f"wrote {args.out}")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("dump", type=Path)
    parser.add_argument("--catalog", type=Path, required=True, help="catalog.json, for the vehicles' model names")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--image-base", type=lambda text: int(text, 16), default=IMAGE_BASE_IN_DUMP)
    parser.add_argument("--name-table-group", type=lambda text: int(text, 16), default=NAME_TABLE_GROUP)
    args = parser.parse_args(argv)
    try:
        run(args)
    except (DumpError, OSError, struct.error) as error:
        sys.exit(f"error: {error}")


if __name__ == "__main__":
    main(sys.argv[1:])
