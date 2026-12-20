# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests for catalog-wardrobe-table.py.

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


table = load("catalog-wardrobe-table")

PERSON_BODY = f"0x{table.PERSON_CATEGORIES[1]:08X}"
TATTOO_CATEGORY = joaat("tattooarmsleevelt")


def piece(key, category, state=None):
    return [f"0x{key:08X}", category, None, state]


def ped(model, pieces, outfits):
    return {"name": f"ped_{model}", "hash": f"0x{model:016X}", "wardrobe": {"items": len(pieces), "pieces": pieces, "outfits": outfits}}


def catalog():
    person = ped(
        0x20,
        [piece(0x10, PERSON_BODY), piece(0x11, "hair"), piece(0x12, "shoes"), piece(0x12, "shoes", "0x00000007"), piece(0x13, "0x00000000")],
        [["0xAAAA0001", "outfit_00", 1, 1.0, None, [0, 1, 2, 3]], ["0xAAAA0002", None, 0, None, None, [2]]],
    )
    animal = ped(0x10, [piece(0x30, "fullbody")], [["0xAAAA0003", "outfit_00", 1, 0.0, None, [0]]])
    styles = [
        {"name": None, "hash": "0x00000040", "class": "Hair", "stats": {"Category": "hair", "CategoryHash": f"0x{joaat('hair'):08X}"}, "source": "ped-kits"},
        {"name": "hair_named", "hash": "0x00000041", "class": "Hair", "stats": {"Category": "hair", "CategoryHash": f"0x{joaat('hair'):08X}"}, "source": "item-database"},
        {"name": None, "hash": "0x00000013", "class": "Tattoos", "stats": {"Category": "tattooarmsleevelt", "CategoryHash": f"0x{TATTOO_CATEGORY:08X}", "Zone": "Left arm"}, "source": "item-database"},
    ]
    clothing = [
        {"name": "garment_shoes_a", "hash": "0x00000012", "stats": {"Category": "shoes"}},
        {"name": "garment_shirt_unworn", "hash": "0x00000050", "stats": {"Category": "tshirts"}},
        {"name": "garment_piercing", "hash": "0x00000051", "stats": {"Category": "piercings"}},
        {"name": "costume_x", "hash": "0x00000052", "stats": {"Category": "outfit"}, "costume": True},
    ]
    return {"peds": [person, animal], "styles": styles, "clothing": clothing}


def sections(text):
    found = {}
    current = None
    for line in text.splitlines():
        if line.startswith("#"):
            continue
        if line.startswith("["):
            current = found.setdefault(line.strip("[]"), [])
        else:
            current.append(line.split("\t"))
    return found


class Build(unittest.TestCase):
    def setUp(self):
        self.text, self.report, self.largest, self.not_people = table.build(catalog())
        self.sections = sections(self.text)
        self.categories = [int(row[0], 16) for row in self.sections["categories"]]
        self.pieces = [int(row[0], 16) for row in self.sections["pieces"]]

    def test_the_same_input_gives_the_same_bytes(self):
        self.assertEqual(table.build(catalog())[0], self.text)

    def test_sections_in_order(self):
        self.assertEqual(list(self.sections), ["categories", "pieces", "wardrobes", "models", "variants", "outfits"])

    def test_pieces_named_by_name_then_by_key(self):
        # hair_named, garment_piercing, garment_shoes_a by name; then 0x10, 0x11, 0x13, 0x30, 0x40.
        self.assertEqual(self.pieces, [0x51, 0x12, 0x41, 0x10, 0x11, 0x13, 0x30, 0x40])
        self.assertNotIn(0x50, self.pieces)  # a database garment no wardrobe holds, not a style
        self.assertNotIn(0x52, self.pieces)  # a costume is an outfit, not a piece

    def test_categories_carry_their_group_and_flags(self):
        rows = {int(row[0], 16): row[1:] for row in self.sections["categories"]}
        self.assertEqual(rows[joaat("hair")], ["hair", "hair", "-", "e"])
        self.assertEqual(rows[TATTOO_CATEGORY], ["tattooarmsleevelt", "tattoo", "Left arm", "es"])
        self.assertEqual(rows[joaat("piercings")], ["piercings", "jewellery", "-", "e"])
        self.assertEqual(rows[joaat("shoes")], ["shoes", "clothing", "-", "-"])
        groups = [row[2] for row in self.sections["categories"]]
        self.assertEqual(groups, sorted(groups, key=table.GROUPS.index))

    def test_an_unknown_wardrobe_category_takes_the_styles(self):
        tattoo = self.pieces.index(0x13)
        category = int(self.sections["pieces"][tattoo][1], 16)
        self.assertEqual(self.categories[category], TATTOO_CATEGORY)

    def test_database_flag(self):
        flags = {int(row[0], 16): row[2] for row in self.sections["pieces"]}
        self.assertEqual((flags[0x12], flags[0x41], flags[0x40], flags[0x10]), ("d", "d", "-", "-"))

    def test_models_wardrobes_and_people(self):
        models = {int(row[0], 16): row[1:] for row in self.sections["models"]}
        self.assertEqual(models[0x20][1], "h")
        self.assertEqual(models[0x10][1], "-")
        self.assertEqual(self.not_people, [0x10])
        wardrobe = self.sections["wardrobes"][int(models[0x20][0], 16)][0]
        # 0x12, 0x10, 0x11, 0x13 sit at 1, 3, 4, 5.
        self.assertEqual(wardrobe, "1,3-5")

    def test_outfits_point_into_their_models_wardrobe(self):
        outfits = [row for row in self.sections["outfits"] if int(row[0], 16) == 0x20]
        # The wardrobe lists 0x12, 0x10, 0x11, 0x13; the first outfit wears 0x10, 0x11, 0x12 (the
        # second colour of 0x12 is the same piece, once).
        self.assertEqual(outfits[0][1:], ["aaaa0001", "p", "1,2,0", "-"])
        self.assertEqual(outfits[1][1:], ["aaaa0002", "-", "0", "-"])
        self.assertEqual(self.largest[0], 3)

    def test_a_pieces_other_colours_and_an_outfits(self):
        # 0x12 is first in the wardrobe; its colour 7 besides the normal one.
        self.assertEqual(self.sections["variants"], [["0000000000000020", "0:00000007"]])
        coloured = ped(
            0x40,
            [piece(0x12, "shoes", "0x00000009"), piece(0x12, "shoes", "0x00000007"), piece(0x11, "hair")],
            [["0xAAAA0004", None, 0, None, None, [2, 0, 1]]],
        )
        found = sections(table.build({"peds": [coloured]})[0])
        self.assertEqual(found["variants"], [["0000000000000040", "1:00000007,00000009"]])
        # The outfit wears 0x11 then 0x12, first in colour 9: index 1 of 0x12's list.
        self.assertEqual(found["outfits"][0][3:], ["0,1", "1:1"])

    def test_ranges(self):
        self.assertEqual(table.ranges([0, 1, 2, 5, 7, 8]), "0-2,5,7-8")
        self.assertEqual(table.ranges([]), "")

    def test_an_outfit_is_cut_to_a_skins_pieces(self):
        many = table.SKIN_PIECES + 3
        big = ped(0x30, [piece(0x1000 + at, "shoes") for at in range(many)], [["0xAAAA0009", None, 0, None, None, list(range(many))]])
        text, _, largest, _ = table.build({"peds": [big]})
        outfit = sections(text)["outfits"][0]
        self.assertEqual(len(outfit[3].split(",")), table.SKIN_PIECES)
        self.assertEqual(largest[0], many)

    def test_counts(self):
        self.assertEqual((self.report["models"], self.report["people"], self.report["outfits"]), (2, 1, 3))
        self.assertEqual(self.report["memberships"], 5)


if __name__ == "__main__":
    unittest.main()
