#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Build the catalog's animations list, and merge it into the local catalog.

    python -I scripts/catalog-animations.py build [--out <staging folder>] [--catalog-dir <dir>]
        [--entries <archive_entries.tsv.gz>] [--labels <labels.jsonl>] [--scripts <hashes.txt>]
    python -I scripts/catalog-animations.py merge <staging folder> <catalog.json>

`build` writes two files to the staging folder (default: <catalog-dir>/staging):

  animations.txt   one clip dictionary a line, by name: the dictionary's name, a tab, its clips'
                   names separated by spaces, and when it has any, a tab and its marks (empty
                   fields at the end are left out):
                   `*` the game's own scripts name the dictionary, `+` it has more clips than
                   the index lists (the list is cut at INDEX_LABEL_CAP labels).
  animations.json  `sources` and `counts` for the kind, as catalog.json keeps them.

`merge` copies animations.txt beside catalog.json (scripts/sync-docs.py copies it from there)
and puts the kind's `sources` and `counts` entries into catalog.json, leaving everything else as
it is. Keep a copy first.

Inputs (all local; nothing here is published but names):

  <entries>   the game's archive index: archive, start, row, type, key, joaat, name, evidence,
              source. A row of type `zcd` is a clip dictionary. Kept only when its evidence is
              `both-hashes-match` and the JOAAT of the name is its `joaat` column.
  <labels>    the asset library's labels: one JSON array a line, [row, match, [labels]]. A
              dictionary's line is the one whose labels hold its name; its clips are the labels
              that end in `.clip`, without the ending. Labels ending in `.anim` are tracks and are
              not published.
  <scripts>   the 32-bit hashes (8 hex digits a line) of the dictionaries the game's scripts name,
              found by a local scan of the decoded script programs. Hashes only: no script code
              or text leaves the machine it was decoded on.

Lengths, tracks and props are not published. Standard library only.
"""

import argparse
import gzip
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import joaat  # noqa: E402


CATALOG = Path(r"C:\Project Americas\romevi-catalog")
ENTRIES = Path(r"C:\Project Americas\asset-research\archive_entries.tsv.gz")
LABELS = Path.home() / "AppData" / "Roaming" / "OpenSix" / "library" / "5872974c9c9b" / "labels.jsonl"
SCRIPTS = Path(r"D:\romevi-dumps\findings\animation-dictionaries-in-scripts.txt")

KIND = "animations"
NAMES_FILE = f"{KIND}.txt"
META_FILE = f"{KIND}.json"

# The archive index's type of a clip dictionary.
DICTIONARY_TYPE = "zcd"
# The evidence a row must carry: both of its hashes are the name's.
PROVEN = "both-hashes-match"
CLIP_ENDING = ".clip"
# The asset library keeps at most this many labels a dictionary; a list that reaches it is cut.
INDEX_LABEL_CAP = 400
# A line's marks.
IN_SCRIPTS = "*"
MORE_CLIPS = "+"


def read_dictionaries(path):
    """Every proven clip dictionary's name, from the archive index."""
    names = set()
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as rows:
        header = next(rows).rstrip("\n").split("\t")
        column = {name: i for i, name in enumerate(header)}
        for line in rows:
            fields = line.rstrip("\n").split("\t")
            if fields[column["type"]] != DICTIONARY_TYPE or fields[column["evidence"]] != PROVEN:
                continue
            name = fields[column["name"]]
            if name and int(fields[column["joaat"]], 16) == joaat(name):
                names.add(name)
    return names


def read_clips(path, names):
    """{dictionary: (its clips, whether the index cut its labels)} for the dictionaries named."""
    clips = {}
    with open(path, encoding="utf-8") as lines:
        for line in lines:
            _row, _match, labels = json.loads(line)
            held = [label for label in labels if label in names]
            if not held:
                continue
            found = sorted({label[: -len(CLIP_ENDING)] for label in labels if label.endswith(CLIP_ENDING)})
            for name in held:
                clips[name] = (found, len(labels) >= INDEX_LABEL_CAP)
    return clips


def read_hashes(path):
    """The 32-bit hashes of a findings file, as numbers; none when there is no file."""
    if path is None or not path.is_file():
        return set()
    return {int(line.strip(), 16) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()}


def line_of(name, clips, more, in_scripts):
    """A dictionary's line of animations.txt."""
    marks = (IN_SCRIPTS if in_scripts else "") + (MORE_CLIPS if more else "")
    return "\t".join([name, " ".join(clips), marks]).rstrip("\t")


def build(names, clips, script_hashes):
    """animations.txt's lines, by name, and the kind's counts."""
    lines = []
    counts = {KIND: 0, f"{KIND}_clips": 0, f"{KIND}_in_scripts": 0, f"{KIND}_without_clips": 0}
    for name in sorted(names):
        found, more = clips.get(name, ([], False))
        in_scripts = joaat(name) in script_hashes
        lines.append(line_of(name, found, more, in_scripts))
        counts[KIND] += 1
        counts[f"{KIND}_clips"] += len(found)
        counts[f"{KIND}_in_scripts"] += in_scripts
        counts[f"{KIND}_without_clips"] += not found
    return lines, counts


def describe(counts):
    return (
        f"The game's {counts[KIND]:,} clip dictionaries (.zcd in its animation archives), each named in the archive "
        "index with both of its hashes proven, and their clips' names as the dictionaries list them "
        f"({counts[f'{KIND}_clips']:,} clips; {counts[f'{KIND}_without_clips']} dictionaries whose clips were not read). "
        f"A dictionary and a clip go by the 32-bit JOAAT of their names. {counts[f'{KIND}_in_scripts']} dictionaries are "
        f"named by the game's own scripts. A list that reached the index's {INDEX_LABEL_CAP} labels is marked as having "
        "more clips than listed. Names only: no lengths, tracks or props."
    )


def cmd_build(args):
    names = read_dictionaries(args.entries)
    clips = read_clips(args.labels, names)
    lines, counts = build(names, clips, read_hashes(args.scripts))
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / NAMES_FILE).write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    meta = {"sources": {KIND: describe(counts)}, "counts": counts}
    (args.out / META_FILE).write_text(json.dumps(meta, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"{KIND}: {counts[KIND]} dictionaries, {counts[f'{KIND}_clips']} clips, {counts[f'{KIND}_in_scripts']} named by scripts")
    print(f"wrote {args.out / NAMES_FILE}")


def merge(meta, catalog):
    """catalog.json with the kind's `sources` and `counts` entries added or replaced."""
    merged = dict(catalog)
    merged["sources"] = {**catalog.get("sources", {}), **meta["sources"]}
    merged["counts"] = {**catalog.get("counts", {}), **meta["counts"]}
    return merged


def cmd_merge(args):
    meta = json.loads((args.staging / META_FILE).read_text(encoding="utf-8"))
    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    names = (args.staging / NAMES_FILE).read_text(encoding="utf-8")
    (args.catalog.parent / NAMES_FILE).write_text(names, encoding="utf-8", newline="\n")
    args.catalog.write_text(json.dumps(merge(meta, catalog), ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"merged {KIND} into {args.catalog} and wrote {args.catalog.parent / NAMES_FILE}")


def main(argv):
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    build_parser = commands.add_parser("build")
    build_parser.add_argument("--catalog-dir", type=Path, default=CATALOG)
    build_parser.add_argument("--entries", type=Path, default=ENTRIES)
    build_parser.add_argument("--labels", type=Path, default=LABELS)
    build_parser.add_argument("--scripts", type=Path, default=SCRIPTS)
    build_parser.add_argument("--out", type=Path)
    merge_parser = commands.add_parser("merge")
    merge_parser.add_argument("staging", type=Path)
    merge_parser.add_argument("catalog", type=Path)
    args = parser.parse_args(argv)
    if args.command == "build":
        args.out = args.out or args.catalog_dir / "staging"
        cmd_build(args)
    else:
        cmd_merge(args)


if __name__ == "__main__":
    main(sys.argv[1:])
