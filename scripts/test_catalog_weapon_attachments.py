# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests for catalog-weapon-attachments.py, on made-up rows.

    python -I -m unittest discover -s scripts -p "test_*.py"
"""

import importlib.util
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), HERE / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


attachments = load("catalog-weapon-attachments")


def row(name, kind="part", slot_name="weaponmodslot_muzzle", fits="", kit=""):
    return {
        "name": name,
        "hash": attachments.hex32(attachments.joaat(name)),
        "kind": kind,
        "slot": "0x00000AAA",
        "slot_name": slot_name,
        "fits_specs": fits,
        "kit_items": kit,
    }


class Entries(unittest.TestCase):
    def test_an_entry_has_its_slot_word_specs_and_kit_contents(self):
        entry = attachments.entry_of(row("weaponmod_example_muzzle", fits="spec_b spec_a"))
        self.assertEqual(entry["class"], "muzzle")
        self.assertEqual(entry["stats"], {"Kind": "part", "Slot": "weaponmodslot_muzzle", "SlotHash": "0x00000AAA"})
        self.assertEqual(entry["fits"], ["spec_b", "spec_a"])
        self.assertNotIn("contents", entry)
        kit = attachments.entry_of(row("weaponkit_example", kind="kit", slot_name="", kit="weaponmod_example_muzzle"))
        self.assertEqual(kit["class"], "slot 0x00000AAA")
        self.assertEqual(kit["contents"], ["weaponmod_example_muzzle"])

    def test_a_name_that_is_not_its_key_is_refused(self):
        wrong = row("weaponmod_example_muzzle")
        wrong["hash"] = "0x00000001"
        with self.assertRaises(ValueError):
            attachments.entry_of(wrong)


class Building(unittest.TestCase):
    def test_the_specs_get_their_attachments_by_slot(self):
        staging = attachments.build(
            [
                row("weaponmod_b_muzzle", fits="spec_a"),
                row("weaponmod_a_muzzle", fits="spec_a spec_b"),
                row("weapondeco_a_tint", kind="decoration", slot_name="weaponmodslot_tint", fits="spec_a"),
                row("weapondeco_loose", kind="decoration", slot_name="weaponmodslot_tint"),
            ]
        )
        self.assertEqual([entry["name"] for entry in staging["weapon_attachments"]], ["weapondeco_a_tint", "weapondeco_loose", "weaponmod_a_muzzle", "weaponmod_b_muzzle"])
        self.assertEqual(
            staging["fields"]["weapon_specs"]["attachments"],
            {"spec_a": {"muzzle": ["weaponmod_a_muzzle", "weaponmod_b_muzzle"], "tint": ["weapondeco_a_tint"]}, "spec_b": {"muzzle": ["weaponmod_a_muzzle"]}},
        )
        self.assertEqual(staging["counts"]["weapon_attachments"], 4)


class Merging(unittest.TestCase):
    def test_merge_replaces_the_list_and_the_fields_and_keeps_the_rest(self):
        catalog = {
            "sources": {"vehicles": "kept"},
            "counts": {"vehicles": 1},
            "vehicles": [{"name": "car"}],
            "weapon_attachments": [{"name": "old"}],
            "weapon_specs": [{"name": "spec_a", "attachments": {"old": ["old"]}}, {"name": "spec_c", "attachments": {"old": ["old"]}}],
        }
        staging = attachments.build([row("weaponmod_a_muzzle", fits="spec_a")])
        merged = attachments.merge(staging, catalog)
        self.assertEqual(merged["vehicles"], [{"name": "car"}])
        self.assertEqual(merged["sources"]["vehicles"], "kept")
        self.assertEqual([entry["name"] for entry in merged["weapon_attachments"]], ["weaponmod_a_muzzle"])
        self.assertEqual(merged["weapon_specs"][0]["attachments"], {"muzzle": ["weaponmod_a_muzzle"]})
        # A spec no longer listed loses the old field.
        self.assertNotIn("attachments", merged["weapon_specs"][1])
        self.assertEqual(catalog["weapon_attachments"], [{"name": "old"}])


if __name__ == "__main__":
    unittest.main()
