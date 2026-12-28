# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests of catalog-effects.py, on made-up data."""

import importlib.util
import struct
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("catalog_effects", Path(__file__).with_name("catalog-effects.py"))
effects = importlib.util.module_from_spec(spec)
spec.loader.exec_module(effects)


def effect_asset(name, loops, key=None):
    """An effect asset with one effect."""
    data = bytearray(0x200)
    dictionary, keys, values, effect, text = 0x40, 0x80, 0x90, 0x100, 0x1C0
    pointer = lambda at: at + effects.POINTER_BASE  # noqa: E731
    struct.pack_into("<Q", data, effects.EFFECTS_POINTER, pointer(dictionary))
    struct.pack_into("<Q", data, dictionary + effects.DICTIONARY_KEYS, pointer(keys))
    struct.pack_into("<H", data, dictionary + effects.DICTIONARY_COUNT, 1)
    struct.pack_into("<Q", data, dictionary + effects.DICTIONARY_VALUES, pointer(values))
    struct.pack_into("<I", data, keys, effects.joaat(name) if key is None else key)
    struct.pack_into("<Q", data, values, pointer(effect))
    struct.pack_into("<Q", data, effect + effects.EFFECT_NAME, pointer(text))
    struct.pack_into("<i", data, effect + effects.EFFECT_LOOPS, loops)
    data[text : text + len(name) + 1] = name.encode() + b"\0"
    return bytes(data)


class Particles(unittest.TestCase):
    def test_an_effect_is_read_with_its_loop_count(self):
        self.assertEqual(effects.effects_of(effect_asset("test_smoke", -1)), [("test_smoke", -1)])

    def test_a_name_that_is_not_its_hash_stops(self):
        with self.assertRaises(ValueError):
            effects.effects_of(effect_asset("test_smoke", 0, key=1))

    def test_an_effect_in_two_assets_is_one_entry(self):
        entries = effects.particle_entries({"b": [("spark", 0)], "a": [("spark", 0), ("fire_big", -1)]})
        self.assertEqual([(e["name"], e["class"], e["looped"]) for e in entries], [("fire_big", "a", True), ("spark", "a", False)])
        self.assertEqual(entries[1]["stats"]["Asset"], ["a", "b"])


class Names(unittest.TestCase):
    def rows(self, *rows):
        return [{"kind": "enum_value", "owner_hash": "0x1", "candidate_spellings": c, "resolved_name": n, "field_offset_or_enum_value": v, "schema_hash": h} for v, n, c, h in rows]

    def test_a_single_candidate_is_concluded_and_two_are_no_name(self):
        rows = self.rows(("2", "", "A_X", "0xC"), ("1", "A_Y", "", "0xB"), ("3", "", "A_P|A_Q", "0xD"))
        self.assertEqual(effects.read_enum(rows, "0x1"), [(1, "A_Y", True, "0xB"), (2, "A_X", False, "0xC"), (3, "", True, "0xD")])

    def test_a_numbered_entry_says_what_is_not_known(self):
        self.assertEqual(effects.numbered(7, "", True, "0xD", "^A_")["display_name"], "7: meaning not known yet")
        concluded = effects.numbered(7, "A_CanFlyFar", False, "0xD", "^A_")
        self.assertEqual((concluded["display_name"], concluded["name_source"]), ("7: Can fly far (concluded)", "concluded"))


class Merge(unittest.TestCase):
    def test_weapons_get_their_ammunition_and_ammunition_only_specs_that_exist(self):
        catalog = {"game_build": "1", "weapons": [{"name": "weapon_a"}, {"name": "weapon_b"}], "weapon_specs": [{"name": "weaponspec_a_default"}, {"name": "vehicle_weaponspec_c_default"}]}
        fits = [effects.default_spec(name) for name in ("vehicle_weapon_c", "weapon_a", "weapon_z")]
        staging = {"lists": {"ammo": [{"name": "ammo_a", "fits": fits}]}, "weapons": {"weapon_a": ["ammo_a"]}, "sources": {"ammo": "x"}, "counts": {"ammo": 1}}
        merged = effects.merge(staging, catalog)
        self.assertEqual(merged["ammo"][0]["fits"], ["weaponspec_a_default"])
        self.assertEqual(merged["weapons"][0]["links"], {"Ammunition": ["ammo/ammo_a"]})
        self.assertEqual(merged["weapons"][1], {"name": "weapon_b"})
        self.assertEqual(merged["game_build"], "1")


if __name__ == "__main__":
    unittest.main()
