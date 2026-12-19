# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests for catalog-vehicle-parts.py, on made-up parts.

    python -I -m unittest discover -s scripts -p "test_*.py"
"""

import importlib.util
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), HERE / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


parts_script = load("catalog-vehicle-parts")


def part(name, slot_name, item=""):
    return {"name": name, "slot": "0x00000BBB", "slot_name": slot_name, "item_name": item}


def key(name):
    return parts_script.joaat(name)


UNNAMED = 0x0000ABCD
PARTS = {
    key("cmn_statmod_engine2"): part("cmn_statmod_engine2", "engine"),
    key("cmn_statmod_engine1"): part("cmn_statmod_engine1", "engine", "vehiclemod_cmn_statmod_engine1"),
    key("cmn_statmod_induction_turbo_1"): part("cmn_statmod_induction_turbo_1", "induction"),
    key("cmn_statmod_induction_supercharger_1"): part("cmn_statmod_induction_supercharger_1", "induction"),
    key("car_a_wheel"): part("car_a_wheel", "wheels"),
    UNNAMED: part("", ""),
}
BY_MODEL = {"car_a": list(PARTS), "car_b": [key("cmn_statmod_engine1")]}


class Upgrades(unittest.TestCase):
    def test_a_performance_part_has_its_slot_family_and_level(self):
        self.assertEqual(parts_script.upgrade_of(part("cmn_statmod_engine3", "engine")), ("engine", "engine", 3))
        self.assertEqual(parts_script.upgrade_of(part("cmn_statmod_intakes_02", "intakes")), ("intakes", "intakes", 2))
        self.assertEqual(parts_script.upgrade_of(part("cmn_statmod_airfilter_01", "intakes")), ("intakes", "airfilter", 1))
        # Only in its own slot, and only a performance part.
        self.assertIsNone(parts_script.upgrade_of(part("cmn_statmod_engine3", "livery")))
        self.assertIsNone(parts_script.upgrade_of(part("car_a_wheel", "wheels")))

    def test_upgrades_go_lowest_level_first_and_families_apart(self):
        upgrades = parts_script.upgrades_by_model(parts_script.upgrade_rows(PARTS, BY_MODEL))
        self.assertEqual(
            upgrades["car_a"],
            {
                "engine": ["cmn_statmod_engine1", "cmn_statmod_engine2"],
                "induction": {"supercharger": ["cmn_statmod_induction_supercharger_1"], "turbo": ["cmn_statmod_induction_turbo_1"]},
            },
        )
        self.assertEqual(upgrades["car_b"], {"engine": ["cmn_statmod_engine1"]})

    def test_the_upgrades_table_has_a_row_a_part(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / "upgrades.tsv"
            parts_script.write_upgrades(parts_script.upgrade_rows(PARTS, BY_MODEL), out)
            lines = out.read_text(encoding="utf-8").splitlines()
        self.assertEqual(lines[0], "model\tslot\tfamily\tlevel\tpart")
        self.assertEqual(lines[1], "car_a\tengine\tengine\t1\tcmn_statmod_engine1")
        self.assertEqual(len(lines), 1 + 4 + 1)


class Building(unittest.TestCase):
    def test_entries_name_their_slot_item_level_and_vehicles(self):
        staging = parts_script.build(PARTS, BY_MODEL)
        entries = {entry["hash"]: entry for entry in staging["vehicle_parts"]}
        engine = entries[parts_script.hex32(key("cmn_statmod_engine1"))]
        self.assertEqual(engine["stats"], {"Slot": "engine", "SlotHash": "0x00000BBB", "Item": "vehiclemod_cmn_statmod_engine1", "Level": 1, "Vehicles": 2})
        self.assertEqual(engine["fits"], ["car_a", "car_b"])
        unnamed = entries["0x0000ABCD"]
        self.assertIsNone(unnamed["name"])
        self.assertEqual(unnamed["display_name"], "Unnamed slot 0x00000BBB part 0x0000ABCD")
        # The unnamed ones come last.
        self.assertIsNone(staging["vehicle_parts"][-1]["name"])
        self.assertEqual(staging["counts"], {"vehicle_parts": 6, "vehicle_parts_named": 5})
        self.assertEqual(staging["fields"]["vehicles"]["parts"]["car_a"]["slot 0x00000BBB"], ["0x0000ABCD"])

    def test_a_common_part_lists_no_vehicles(self):
        models = [f"car_{number}" for number in range(parts_script.FITS_LISTED_MOST + 1)]
        entry = parts_script.part_entry(1, part("car_a_wheel", "wheels"), models)
        self.assertNotIn("fits", entry)
        self.assertEqual(entry["stats"]["Vehicles"], len(models))


if __name__ == "__main__":
    unittest.main()
