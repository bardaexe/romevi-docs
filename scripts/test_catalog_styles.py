# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests for catalog-styles.py.

    python -I -m unittest discover -s scripts -p "test_*.py"
"""

import importlib.util
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from romevi_hashes import joaat  # noqa: E402


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), HERE / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


styles = load("catalog-styles")

HAIR = joaat("hair")
ARM_LEFT = joaat("tattooarmsleevelt")
UNSPELLED = styles.UNSPELLED_TATTOO_CATEGORIES[0]
SHOES = joaat("shoes")


def ped(name, *pieces, ped_class="Street people"):
    return {"name": name, "hash": f"0x{len(name):016X}", "class": ped_class, "wardrobe": {"pieces": [list(piece) for piece in pieces]}}


class Build(unittest.TestCase):
    def test_the_categories_words_hash_as_the_game_files_them(self):
        # Hashes the game's item database files these categories under.
        self.assertEqual(HAIR, 0x864B03AE)
        self.assertEqual(joaat("haircolor"), 0x83BC550A)
        self.assertEqual(ARM_LEFT, 0x2E3FF261)
        self.assertEqual(joaat("tattoochestrt"), 0x68A2BD50)

    def test_items_of_style_categories_only(self):
        items = {0x1: HAIR, 0x2: SHOES, 0x3: ARM_LEFT}
        entries, report = styles.build(items, [])
        self.assertEqual([entry["hash"] for entry in entries], ["0x00000001", "0x00000003"])
        self.assertEqual(report["from_items"], 2)
        hair, tattoo = entries
        self.assertEqual(hair["class"], "Hair")
        self.assertEqual(hair["stats"], {"Category": "hair", "CategoryHash": "0x864B03AE"})
        self.assertEqual(hair["display_name"], "Unnamed hair 0x00000001")
        self.assertEqual(tattoo["stats"]["Zone"], "Left arm")
        self.assertIsNone(tattoo["name"])
        self.assertEqual(tattoo["source"], "item-database")

    def test_a_category_with_no_word_shows_its_hash_and_no_zone(self):
        entries, _ = styles.build({0x7: UNSPELLED}, [])
        self.assertEqual(entries[0]["stats"]["Category"], f"0x{UNSPELLED:08X}")
        self.assertEqual(entries[0]["stats"]["Zone"], "Unknown")
        self.assertEqual(entries[0]["display_name"], "Unnamed tattoo 0x00000007")

    def test_wardrobe_pieces_add_styles_and_their_peds(self):
        peds = [
            ped("a_m_street_00", ("0x00000009", "0x2E3FF261"), ("0x00000001", "hair"), ("0x00000002", "shoes")),
            ped("player_story000_00", ("0x00000009", "0x2E3FF261"), ped_class="Story protagonists"),
        ]
        entries, report = styles.build({0x1: HAIR}, peds)
        by_hash = {entry["hash"]: entry for entry in entries}
        self.assertEqual(set(by_hash), {"0x00000001", "0x00000009"})
        self.assertEqual(report["from_kits"], 1)
        tattoo = by_hash["0x00000009"]
        self.assertEqual(tattoo["source"], "ped-kits")
        self.assertEqual(tattoo["peds"], ["player_story000_00", "a_m_street_00"])
        self.assertEqual(tattoo["peds_count"], 2)
        self.assertEqual(by_hash["0x00000001"]["source"], "item-database")

    def test_order_by_class_then_category_then_key(self):
        items = {0x5: ARM_LEFT, 0x4: HAIR, 0x3: joaat("makeupblush"), 0x2: HAIR}
        entries, _ = styles.build(items, [])
        self.assertEqual([entry["hash"] for entry in entries], ["0x00000002", "0x00000004", "0x00000003", "0x00000005"])

    def test_names_and_texts_when_known(self):
        name = "hair_test_name"
        key = joaat(name)
        entries, report = styles.build({key: HAIR}, [], [name], {key: ("Buzz cut", "Short")})
        self.assertEqual(entries[0]["name"], name)
        self.assertEqual(entries[0]["display_name"], "Buzz cut")
        self.assertEqual(entries[0]["stats"]["Detail"], "Short")
        self.assertEqual((report["named"], report["texts"]), (1, 1))


if __name__ == "__main__":
    unittest.main()
