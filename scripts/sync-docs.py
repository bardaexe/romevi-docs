#!/usr/bin/env python3
# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Copy ROME VI's documentation from a romevi-server checkout into this site (romevi-docs).

    python scripts/sync-docs.py [<romevi-server checkout>] [--catalog <catalog.json>]

The checkout defaults to ../romevi-server (beside this repository). `npm run sync` runs the
same. Commit what it changes and push: Vercel deploys https://docs.romevi.net, and the portal
API (its MCP server and the catalog search) picks the new content up from there within minutes.

What it copies, into content/ (read by the site's build, which also publishes it for the API):

  site/**             docs/site/: the guides (Markdown with front matter) and _nav.yml
  nav.json            _nav.yml as JSON, so neither the site nor the API needs a YAML parser
  romevi-api.json     docs/api/romevi-api.json: the generated reference (natives included)
  catalog/            the game catalog, when --catalog is given: catalog.json (vehicles,
                      weapons, weapon specs, peds, clothing, blips, markers, weapon
                      attachments, vehicle parts, each in the order
                      the site lists it, and where the data comes from; what the hashes are, in
                      our words),
                      peds-details.jsonl (each ped's wardrobe in full, one line a ped: what
                      only its own page shows; catalog.json keeps its counts and its
                      outfits' names), vehicles-details.jsonl and
                      weapon_specs-details.jsonl (a vehicle's parts and a weapon spec's
                      attachments by slot; catalog.json keeps how many),
                      objects.txt (every object's name, one a line: an object's keys are
                      hashes of its name, which the site and the API compute) and
                      animations.txt (every clip dictionary, one a line: its name, a tab and
                      its clips' names; scripts/catalog-animations.py writes it beside
                      catalog.json), and pictures.tsv (every published picture: its kind,
                      entry, address, the game texture's key and how it was linked)
  SOURCE.json         where it all came from: the server commit, whether its docs had
                      uncommitted changes, the catalog's counts, and when the copy was made

The JSON Schemas of server.toml, relay.toml, manifest.toml and mods.toml go to public/schema/,
which the site serves as /schema/server.json, /schema/relay.json and so on: the address the first line of the files names.

With --catalog, the images the entries name (vehicles, weapon icons, peds, blips, and the
item pictures of hair, tattoos, clothing and vehicle parts in items/) are copied to
public/catalog/<folder>/, which the site serves as /catalog/<folder>/<name>.webp; an
image that is not WebP is converted. The catalog's unnamed renders (ui_renders) are not copied.
Without --catalog, a catalog copied earlier stays as it is.

Line ends become LF, and the reference's \\r\\n inside strings become \\n. Everything else is
copied as it is. Needs PyYAML, and Pillow for --catalog (pip install pyyaml pillow).
"""

import base64
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # romevi_hashes.py; the tests run Python with -I
from romevi_hashes import joaat, model_key  # noqa: E402


ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
IMAGES = ROOT / "public" / "catalog"
# The JSON Schemas of a server's files, served at the address the files' first line names.
SCHEMAS = ROOT / "public" / "schema"
SCHEMA_FILES = {f"{name}.schema.json": f"{name}.json" for name in ("server", "relay", "manifest", "mods")}
PICTURES_COLUMNS = ("kind", "entry", "picture", "texture_key", "linked_by")
API_SCHEMA_VERSION = 4  # the romevi-api.json schema_version the site reads
# Where each field of an outfit row sits (shared/types.ts, WardrobeOutfit).
OUTFIT_HASH, OUTFIT_NAME, OUTFIT_PICKED = 0, 1, 2


def git(repository, *args):
    result = subprocess.run(["git", "-C", str(repository), *args], capture_output=True, text=True)
    return result.stdout.strip() if result.returncode == 0 else None


def with_lf_endings(text):
    return text.replace("\r\n", "\n")


def copy_site(server):
    source = server / "docs" / "site"
    if not (source / "_nav.yml").is_file():
        sys.exit(f"{source} has no _nav.yml: is {server} a romevi-server checkout?")
    target = CONTENT / "site"
    if target.exists():
        shutil.rmtree(target)
    count = 0
    for path in sorted(source.rglob("*")):
        if not path.is_file():
            continue
        destination = target / path.relative_to(source)
        destination.parent.mkdir(parents=True, exist_ok=True)
        if path.suffix in (".md", ".yml", ".yaml"):
            destination.write_text(with_lf_endings(path.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")
        else:
            shutil.copyfile(path, destination)
        count += 1
    return count


def write_nav():
    import yaml  # PyYAML

    navigation = yaml.safe_load((CONTENT / "site" / "_nav.yml").read_text(encoding="utf-8"))
    pages = {page.relative_to(CONTENT / "site").as_posix() for page in (CONTENT / "site").rglob("*.md")}
    for entry in navigation:
        listed = [entry["path"]] if "path" in entry else [page for section in entry.get("sections", []) for page in section["pages"]]
        for page in listed:
            if page not in pages:
                sys.exit(f"_nav.yml lists {page}, which docs/site does not have")
    (CONTENT / "nav.json").write_text(json.dumps(navigation, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def copy_reference(server):
    source = server / "docs" / "api" / "romevi-api.json"
    text = with_lf_endings(source.read_text(encoding="utf-8"))
    # A \r\n escape inside a string (not an escaped backslash before r) becomes \n.
    text = re.sub(r"(?<!\\)\\r\\n", r"\\n", text)
    data = json.loads(text)
    if data.get("schema_version") != API_SCHEMA_VERSION:
        sys.exit(f"romevi-api.json has schema_version {data.get('schema_version')}; the site reads version {API_SCHEMA_VERSION}")
    (CONTENT / "romevi-api.json").write_text(text, encoding="utf-8", newline="\n")
    return data["counts"]


def copy_schemas(server):
    """The schemas of SCHEMA_FILES, which editors fetch from the site."""
    SCHEMAS.mkdir(parents=True, exist_ok=True)
    for source, name in SCHEMA_FILES.items():
        text = with_lf_endings((server / "docs" / "api" / source).read_text(encoding="utf-8"))
        address = json.loads(text).get("$id", "")
        if not address.endswith(f"/schema/{name}"):
            sys.exit(f"{source} says it is served at {address}, not at /schema/{name}")
        (SCHEMAS / name).write_text(text, encoding="utf-8", newline="\n")


# The kinds the website shows. Objects are names only (their keys follow from the names);
# ui_renders are not published.
CATALOG_LISTS = (
    "vehicles",
    "weapons",
    "weapon_specs",
    "peds",
    "clothing",
    "styles",
    "blip_icons",
    "blip_styles",
    "blip_modifiers",
    "blip_colors",
    "marker_types",
    "marker_colors",
    "weapon_attachments",
    "vehicle_parts",
    "ammo",
    "particles",
    "explosions",
    "ped_flags",
)
# Names files beside catalog.json, copied as they are: one entry a line, its name first.
CATALOG_NAMES_FILES = ("animations",)
CATALOG_META = ("game_build", "generated", "sources", "counts")
# What the hashes are, in the site's words (the catalog's own notes are not copied).
HASH_FIELDS = {
    "models": "vehicles, peds, objects: hash = the 64-bit model key that model natives take "
    "(REQUEST_MODEL, IS_MODEL_VALID, CREATE_VEHICLE, GET_ENTITY_MODEL read a full qword): "
    "MurmurHash3_x64_128 of the lowercase ASCII name, seed 0, its first 64-bit half. "
    "joaat = the 32-bit JOAAT of the lowercase name (Hash.Of in a script); the game stores it "
    "next to the key as the name hash, but model natives do not take it.",
    "weapons": "weapons, weapon_specs: hash = the 32-bit JOAAT of the lowercase name; weapon "
    "natives take a 32-bit key (Hash32), e.g. SET_CURRENT_PED_WEAPON.",
    "clothing": "clothing (garments and costumes): hash = the 32-bit JOAAT of the lowercase name, "
    "the key the game files a garment (an item) or a costume (an outfit) under. An item whose name "
    "is not known has name null and is used by this hash; its display_name is a label "
    "(Unnamed <category> 0x...), not the game's.",
    "styles": "styles (hair, facial hair, eyebrows, make-up, their colours, tattoos): hash = the 32-bit "
    "item key, what a skin's pieces take, the same kind of key as a garment's. stats.Category is the item's "
    "category, its word where the word is known, else its hash (CategoryHash); a tattoo's category is its "
    "body zone (stats.Zone). An entry's name is null where it is not known; its display_name is then a "
    "label (Unnamed <category> 0x...), not the game's.",
    "wardrobes": "peds' wardrobes: an outfit's hash is its 32-bit name hash, the JOAAT of its name "
    "where the name is known (outfit_03); a piece's key is the 32-bit item key (the clothing's hash "
    "where the item is in the clothing list); its state, when given, the state's 32-bit key "
    "(none given: base, 0x44E21C90, the JOAAT of base).",
    "blips": "blip_icons, blip_styles, blip_modifiers, blip_colors: hash = the 32-bit JOAAT of the "
    "lowercase name, the key the game files the icon, style, modifier or colour under. "
    "SET_BLIP_SPRITE takes an icon's; BLIP_ADD_FOR_COORDS, BLIP_ADD_FOR_ENTITY, BLIP_ADD_FOR_RADIUS, "
    "_BLIP_ADD_FOR_STYLE and _BLIP_SET_STYLE a style's; BLIP_ADD_MODIFIER and BLIP_REMOVE_MODIFIER a "
    "modifier's. Styles and modifiers name their icon and colour by these keys (links). An entry "
    "whose name is not known has name null. swatch = a colour's RGBA as 8 hex digits.",
    "markers": "marker_types, marker_colors: hash = the 32-bit JOAAT of the lowercase name: the keys "
    "of a marker's type and colour, both carried in the structure _CREATE_MARKER reads.",
    "weapon_attachments": "weapon_attachments: hash = the 32-bit JOAAT of the lowercase name (weaponmod_, "
    "weapondeco_, weaponkit_): the key the weapon object natives take (_ADD_WEAPON_OBJECT_COMPONENTS, "
    "_REMOVE_WEAPON_OBJECT_COMPONENT, _IS_WEAPON_MOD_ON_WEAPON_OBJECT) and player:GiveWeapon's attachments. "
    "fits = the weapon specs whose list has it.",
    "particles": "particles: hash = the 32-bit JOAAT of the effect's name; class = the asset it is in; "
    "natives and ParticleEffect take both, by name or hash.",
    "ped_flags": "explosions, ped_flags: natives take stats.Number, the number the title begins with; "
    "hash = the 32-bit JOAAT of the name alone.",
    "vehicle_parts": "vehicle_parts: hash = the part key, the 32-bit JOAAT of the part's own name, without "
    "vehiclemod_: the key VI_APPLY_VEHICLE_LOOK_RECIPE and vehicle:SetParts take. A vehiclemod_ name is the "
    "part's shop item (stats.Item), not the part: its hash is not a part key. A part whose name is not known "
    "has name null and is used by this hash; its display_name is a label (Unnamed <slot> part 0x...). "
    "Vehicles carry upgrades (the performance parts by slot, lowest level first) and parts by slot.",
}


def wardrobe_summary(wardrobe):
    """What catalog.json (the lists, the API, MCP) keeps of a ped's wardrobe: its counts and its
    outfits' names (an outfit whose name is not known by its hash)."""
    outfits = wardrobe.get("outfits", [])
    return {
        "items": wardrobe.get("items", 0),
        "outfits": len(outfits),
        "picked": sum(1 for outfit in outfits if outfit[OUTFIT_PICKED]),
        "names": [outfit[OUTFIT_NAME] or outfit[OUTFIT_HASH] for outfit in outfits],
    }


# Fields only an entry's own page shows, by kind: written in full to <kind>-details.jsonl (one
# line an entry: {"slug", field: value}, in the kind's order) and kept in catalog.json as the
# summary the function gives.
def slots_summary(slots):
    """What catalog.json keeps of a vehicle's parts or a weapon spec's attachments by slot: how
    many, in how many slots."""
    return {"parts": sum(len(names) for names in slots.values()), "slots": len(slots)}


DETAILS = {
    "peds": {"wardrobe": wardrobe_summary},
    "vehicles": {"parts": slots_summary},
    "weapon_specs": {"attachments": slots_summary},
}
# Kinds listed by name alone, the entries known by their key only last in the file's own order;
# the others put those with a picture first, then those with a display name, then the rest, each
# by name.
CATALOG_BY_NAME = (
    "clothing",
    "styles",
    "blip_styles",
    "blip_modifiers",
    "blip_colors",
    "marker_types",
    "marker_colors",
    "weapon_attachments",
    "vehicle_parts",
)


# Kinds whose order is their own: by number, or by the asset they are in.
CATALOG_AS_GIVEN = ("ammo", "particles", "explosions", "ped_flags")


def catalog_order(kind, entries):
    """The order the website and the API list a kind in (both keep the file's order)."""

    def name(entry):
        return entry.get("name") or "~"

    if kind in CATALOG_AS_GIVEN:
        return entries
    if kind in CATALOG_BY_NAME:
        return sorted(entries, key=name)
    return sorted(entries, key=lambda entry: (not entry.get("image"), not entry.get("display_name"), name(entry)))


def copy_catalog(path):
    from PIL import Image  # Pillow, for an image that is not WebP yet

    catalog = json.loads(path.read_text(encoding="utf-8"))
    target = CONTENT / "catalog"
    if target.exists():
        shutil.rmtree(target)
    target.mkdir(parents=True)
    if IMAGES.exists():
        shutil.rmtree(IMAGES)
    summary = {key: catalog[key] for key in CATALOG_META if key in catalog}
    summary["hash_fields"] = HASH_FIELDS
    images = {}
    mapping = []
    for kind in CATALOG_LISTS:
        entries = catalog.get(kind, [])
        for entry in entries:
            entry.pop("image_source", None)
            image = entry.get("image")
            if not image:
                entry.pop("image", None)
                continue
            source = Path(image) if Path(image).is_absolute() else path.parent / image
            if not source.is_file():
                print(f"note: {kind}/{entry['name']}: no image at {source}")
                entry.pop("image")
                continue
            name = source.stem + ".webp"
            folder = source.parent.name
            published = IMAGES / folder / name
            if published not in images:
                published.parent.mkdir(parents=True, exist_ok=True)
                if source.suffix.lower() == ".webp":
                    shutil.copyfile(source, published)
                else:
                    with Image.open(source) as picture:
                        picture.save(published, "WEBP", quality=80, method=6)
                images[published] = published.stat().st_size
            entry["image"] = f"/catalog/{folder}/{name}"
            mapping.append((kind, entry["name"] or entry["hash"], entry["image"], entry.get("image_texture_key", ""), entry.get("image_link", "")))
        summary[kind] = catalog_order(kind, entries)
    details = write_details(summary, target)
    (target / "catalog.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    # Which game texture each published picture is, and how it was linked: the record of the
    # pictures, kept only here (romevi-server holds neither the pictures nor this list).
    lines = ["\t".join(PICTURES_COLUMNS)] + ["\t".join(str(value).replace("\t", " ") for value in row) for row in sorted(mapping)]
    (target / "pictures.tsv").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")

    # Objects: their names only. Each key is checked against model_key and joaat of the name;
    # the few that differ (none so far) are kept with their keys.
    names = []
    odd = {}
    for entry in catalog.get("objects", []):
        name = entry["name"]
        names.append(name)
        key, name_hash = int(entry["hash"], 16), int(entry["joaat"], 16) if entry.get("joaat") else None
        if key != model_key(name) or (name_hash is not None and name_hash != joaat(name)):
            odd[name] = [entry["hash"], entry.get("joaat")]
    names.sort()
    (target / "objects.txt").write_text("\n".join(names) + "\n", encoding="utf-8", newline="\n")
    # Which of them have a render ("render" in the local catalog): a bit per line of objects.txt,
    # lowest bit first, in base64. The renders themselves are in the pictures' storage.
    rendered = {entry["name"] for entry in catalog.get("objects", []) if entry.get("render")}
    if rendered:
        bits = bytearray((len(names) + 7) // 8)
        for index, name in enumerate(names):
            if name in rendered:
                bits[index // 8] |= 1 << (index % 8)
        pictures = {"names": len(names), "bits": base64.b64encode(bytes(bits)).decode("ascii")}
        (target / "objects-pictures.json").write_text(json.dumps(pictures) + "\n", encoding="utf-8", newline="\n")
    if odd:
        (target / "objects-keys.json").write_text(json.dumps(odd, indent=1) + "\n", encoding="utf-8", newline="\n")
        print(f"note: {len(odd)} objects whose keys are not their names' hashes; kept in objects-keys.json")
    kinds = {kind: len(summary[kind]) for kind in CATALOG_LISTS} | {"objects": len(names)}

    # Names files the catalog keeps as they are (animations.txt from catalog-animations.py).
    for kind in CATALOG_NAMES_FILES:
        source = path.parent / f"{kind}.txt"
        if source.is_file():
            shutil.copyfile(source, target / source.name)
            kinds[kind] = sum(1 for line in source.read_text(encoding="utf-8").splitlines() if line.strip())
    return kinds, details, len(images), sum(images.values())


def write_details(catalog, target):
    """Moves the DETAILS fields of `out`'s entries to <kind>-details.jsonl, leaving their
    summaries; returns {kind: how many entries have details} and the wardrobes' counts."""
    counts = {}
    for kind, fields in DETAILS.items():
        lines = []
        for entry in catalog.get(kind, []):
            line = {}
            for field, summary in fields.items():
                value = entry.pop(field, None)
                if value is not None:
                    line[field] = value
                    entry[field] = summary(value)
            if line:
                lines.append(json.dumps({"slug": entry["name"] or entry["hash"], **line}, ensure_ascii=False, separators=(",", ":")))
        if lines:
            (target / f"{kind}-details.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
            counts[kind] = len(lines)
    wardrobes = [ped["wardrobe"] for ped in catalog.get("peds", []) if "wardrobe" in ped]
    if wardrobes:
        counts["wardrobes"] = {"peds": len(wardrobes), "outfits": sum(wardrobe["outfits"] for wardrobe in wardrobes)}
    return counts


def main(argv):
    catalog = None
    if "--catalog" in argv:
        at = argv.index("--catalog")
        catalog = Path(argv[at + 1]).resolve()
        del argv[at : at + 2]
    if len(argv) > 1:
        sys.exit(__doc__)
    server = Path(argv[0]).resolve() if argv else (ROOT.parent / "romevi-server").resolve()
    CONTENT.mkdir(parents=True, exist_ok=True)

    pages = copy_site(server)
    write_nav()
    counts = copy_reference(server)
    copy_schemas(server)

    previous = CONTENT / "SOURCE.json"
    record = {
        "repository": "romevi-server",
        "commit": git(server, "rev-parse", "HEAD"),
        "commit_date": git(server, "log", "-1", "--format=%cI"),
        "branch": git(server, "rev-parse", "--abbrev-ref", "HEAD"),
        # Uncommitted changes under docs/ at the time of the copy: the commit alone does not say
        # what was copied.
        "docs_modified": bool(git(server, "status", "--porcelain", "--", "docs")),
        "synced_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "guides": pages,
        "reference": counts,
        "catalog": None,
    }
    if catalog:
        kinds, details, images, size = copy_catalog(catalog)
        record["catalog"] = {"source": catalog.name, "kinds": kinds, "details": details, "images": images, "image_bytes": size}
        print(f"catalog: {kinds}, details {details}, {images} images, {size / 1e6:.1f} MB of WebP")
    elif previous.is_file():
        record["catalog"] = json.loads(previous.read_text(encoding="utf-8")).get("catalog")
    previous.write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"synced {pages} guide files and the reference from romevi-server {record['commit']}"
          + (" (with uncommitted changes in docs/)" if record["docs_modified"] else ""))


if __name__ == "__main__":
    main(sys.argv[1:])
