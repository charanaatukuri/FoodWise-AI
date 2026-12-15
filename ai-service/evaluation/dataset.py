"""Validate annotation and rights records without decoding images."""

import hashlib
import json
import re
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

Record = dict[str, Any]
VERSION = 1
LANGUAGES = {"en", "te", "hi", "und"}
SCRIPTS = {"Latn", "Telu", "Deva", "Zyyy"}
CONDITIONS = {"clean", "glare", "shadow", "rotated", "blur", "curved", "low_contrast", "overexposed", "underexposed"}
ABSENT = {"missing", "unreadable", "unknown", "not_applicable"}
STATES = ABSENT | {"present"}
QUANTITY_UNITS = {"g", "kg", "mL", "L", "piece"}
NUTRITION_UNITS = {"g", "mg", "µg", "kcal", "kJ", "%", "IU", "mL"}
BASES = {"per_100_g", "per_100_ml", "per_serving", "per_packet"}
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}")
SHA256 = re.compile(r"[0-9a-f]{64}")
DECIMAL = re.compile(r"[0-9]+(?:\.[0-9]+)?")
WINDOWS_DEVICE = re.compile(r"CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[1-9¹²³]", re.IGNORECASE)


class DatasetError(ValueError):
    """A malformed or inconsistent evaluation dataset."""


def _plain_json_pairs(pairs: list[tuple[str, Any]]) -> Record:
    record = {}
    for key, value in pairs:
        if key in record:
            raise DatasetError(f"duplicate JSON key {key!r}")
        record[key] = value
    return record


def load_jsonl(path: Path) -> list[Record]:
    """Load UTF-8 JSONL objects with line numbers on malformed data."""
    records = []
    with path.open(encoding="utf-8") as stream:
        for number, line in enumerate(stream, 1):
            if not line.strip():
                continue
            try:
                record = json.loads(line, object_pairs_hook=_plain_json_pairs, parse_constant=_reject_constant)
                if not isinstance(record, dict):
                    raise DatasetError("expected a JSON object")
            except (ValueError, RecursionError) as error:
                raise DatasetError(f"{path.name}:{number}: {error}") from error
            records.append(record)
    return records


def _reject_constant(value: str) -> None:
    raise DatasetError(f"{value} is not a JSON number")


def _fields(value: Any, fields: str, where: str) -> Record:
    if not isinstance(value, dict):
        raise DatasetError(f"{where}: expected an object")
    missing = set(fields.split()) - value.keys()
    if missing:
        raise DatasetError(f"{where}: missing fields {', '.join(sorted(missing))}")
    return value


def _text(value: Any, where: str) -> None:
    if not isinstance(value, str) or not value.strip():
        raise DatasetError(f"{where}: expected nonempty text")


def _pattern(value: Any, pattern: re.Pattern[str], where: str) -> None:
    if not isinstance(value, str) or not pattern.fullmatch(value):
        raise DatasetError(f"{where}: invalid format")


def _choice(value: Any, choices: set[str], where: str) -> None:
    if not isinstance(value, str) or value not in choices:
        raise DatasetError(f"{where}: unsupported value")


def _tags(value: Any, choices: set[str], where: str) -> None:
    if not isinstance(value, list) or not value:
        raise DatasetError(f"{where}: expected a nonempty tag list")
    for tag in value:
        _choice(tag, choices, where)
    if len(value) != len(set(value)):
        raise DatasetError(f"{where}: duplicate tag")


def _indexed(records: list[Record], key: str, where: str) -> dict[str, Record]:
    result = {}
    for number, raw in enumerate(records, 1):
        label = f"{where} record {number}"
        record = _fields(raw, f"schema_version {key}", label)
        if type(record["schema_version"]) is not int or record["schema_version"] != VERSION:
            raise DatasetError(f"{label}: unsupported schema version")
        value = record[key]
        _pattern(value, ID, f"{label}.{key}")
        if value in result:
            raise DatasetError(f"{label}: duplicate {key} {value!r}")
        result[value] = record
    return result


def _image_path(root: Path, value: Any) -> Path:
    _text(value, "image_path")
    if any(char in value for char in '\\:<>"|?*') or any(ord(char) < 32 for char in value):
        raise DatasetError("image_path: unsafe characters")
    parts = value.split("/")
    if any(not part or part in {".", ".."} or part.endswith((".", " "))
           or WINDOWS_DEVICE.fullmatch(part.split(".")[0].rstrip()) for part in parts):
        raise DatasetError("image_path: expected a relative path without dot segments")
    target = root.joinpath(*parts).resolve()
    if not target.is_relative_to(root):
        raise DatasetError("image_path: resolves outside the dataset root")
    return target


def _reading(raw: Any, where: str, numeric: bool = False) -> Record:
    fields = "status printed normalized" if numeric else "status printed"
    value = _fields(raw, fields, where)
    _choice(value["status"], STATES, f"{where}.status")
    if value["status"] == "present":
        _text(value["printed"], f"{where}.printed")
        if numeric and value["normalized"] is not None:
            _pattern(value["normalized"], DECIMAL, f"{where}.normalized")
    elif value["printed"] is not None or (numeric and value["normalized"] is not None):
        raise DatasetError(f"{where}: unavailable reading must use null values")
    return value


def _label(raw: Any, key: str, choices: set[str], where: str) -> None:
    _choice(raw[key], choices | ABSENT, f"{where}.{key}")
    printed = raw[f"{key}_printed"]
    if raw[key] in choices:
        _text(printed, f"{where}.{key}_printed")
    elif printed is not None:
        if raw[key] != "unknown":
            raise DatasetError(f"{where}.{key}_printed: expected null for unavailable value")
        _text(printed, f"{where}.{key}_printed")


def _nutrition(record: Record, where: str) -> None:
    table = _fields(record["nutrition"], "status fields", f"{where}.nutrition")
    _choice(table["status"], STATES, f"{where}.nutrition.status")
    if not isinstance(table["fields"], list) or bool(table["fields"]) != (table["status"] == "present"):
        raise DatasetError(f"{where}.nutrition.fields: expected fields only for a present table")
    for field in table["fields"]:
        nutrient = _fields(field, "name_printed value unit unit_printed basis basis_printed", "nutrition field")
        _text(nutrient["name_printed"], "nutrition name_printed")
        _reading(nutrient["value"], "nutrition value", numeric=True)
        _label(nutrient, "unit", NUTRITION_UNITS, "nutrition")
        _label(nutrient, "basis", BASES, "nutrition")
    for key in ("packet_quantity", "serving_size"):
        quantity = _fields(record[key], "value unit unit_printed", key)
        value = _reading(quantity["value"], f"{key}.value", numeric=True)
        _label(quantity, "unit", QUANTITY_UNITS, key)
        if value["status"] in {"missing", "not_applicable"} and quantity["unit"] != value["status"]:
            raise DatasetError(f"{key}: missing or inapplicable quantity cannot have a unit")


def _regions(record: Record, where: str) -> None:
    dims = record["dimensions"]
    if dims is not None:
        _fields(dims, "width height", f"{where}.dimensions")
        if any(type(dims[key]) is not int or dims[key] <= 0 for key in ("width", "height")):
            raise DatasetError(f"{where}: invalid dimensions")
    regions, unreadable = record["regions"], record["unreadable_region_ids"]
    if not isinstance(regions, list) or not isinstance(unreadable, list) or (regions and dims is None):
        raise DatasetError(f"{where}: regions require dimensions and region lists")
    ids, unreadable_ids = set(), []
    for index, raw in enumerate(regions, 1):
        region = _fields(raw, "id order polygon text", f"{where}.region")
        _pattern(region["id"], ID, f"{where}.region.id")
        if region["id"] in ids or type(region["order"]) is not int or region["order"] != index:
            raise DatasetError(f"{where}: duplicate region ID or invalid reading order")
        ids.add(region["id"])
        polygon = region["polygon"]
        if not isinstance(polygon, list) or len(polygon) < 3 or any(
            not isinstance(pt, list) or len(pt) != 2 or any(type(n) is not int for n in pt)
            or not 0 <= pt[0] <= dims["width"] or not 0 <= pt[1] <= dims["height"] for pt in polygon
        ):
            raise DatasetError(f"{where}: invalid polygon coordinates")
        area = sum(x * yy - xx * y for (x, y), (xx, yy) in zip(polygon, polygon[1:] + polygon[:1]))
        if not area or len({tuple(point) for point in polygon}) != len(polygon):
            raise DatasetError(f"{where}: degenerate polygon")
        if _reading(region["text"], f"{where}.region.text")["status"] == "unreadable":
            unreadable_ids.append(region["id"])
    if unreadable != unreadable_ids:
        raise DatasetError(f"{where}: unreadable_region_ids must match unreadable regions in reading order")


def _rights(record: Record, where: str) -> None:
    _fields(record, "image_id source collected_on permission_scope redistribution_conditions "
            "attribution sha256 may_evaluate may_redistribute", where)
    _pattern(record["image_id"], ID, f"{where}.image_id")
    _pattern(record["sha256"], SHA256, f"{where}.sha256")
    for field in ("source", "permission_scope", "redistribution_conditions", "attribution"):
        _text(record[field], f"{where}.{field}")
    try:
        if date.fromisoformat(record["collected_on"]).isoformat() != record["collected_on"]:
            raise ValueError("expected YYYY-MM-DD")
    except (TypeError, ValueError) as error:
        raise DatasetError(f"{where}: invalid collected_on date") from error
    for key in ("may_evaluate", "may_redistribute"):
        if type(record[key]) is not bool:
            raise DatasetError(f"{where}.{key}: expected a boolean")


@dataclass(frozen=True)
class Dataset:
    """Validated manifests, keyed by their stable IDs."""

    products: dict[str, Record]
    images: dict[str, Record]
    rights: dict[str, Record]


def validate_dataset(
    root: Path, products: list[Record], annotations: list[Record], rights: list[Record], *,
    verify_files: bool = False,
) -> Dataset:
    """Validate metadata and optionally hash original files by streaming bytes."""
    root = root.resolve()
    catalog = _indexed(products, "product_id", "product")
    images = _indexed(annotations, "image_id", "annotation")
    permissions = _indexed(rights, "rights_id", "rights")
    if not catalog or not images:
        raise DatasetError("Dataset must contain products and images")
    for rights_id, entry in permissions.items():
        _rights(entry, f"rights {rights_id}")
    paths, hashes, used_rights, used_products = set(), set(), set(), set()
    for image_id, image in images.items():
        where = f"image {image_id}"
        _fields(image, "product_id session_id image_path sha256 dimensions languages scripts conditions "
                "ground_truth regions ingredients declared_allergens precautionary_allergens nutrition "
                "packet_quantity serving_size unreadable_region_ids review_status rights_id origin source_image_id", where)
        for key in ("product_id", "session_id", "rights_id"):
            _pattern(image[key], ID, f"{where}.{key}")
        product, rights_id = image["product_id"], image["rights_id"]
        if product not in catalog:
            raise DatasetError(f"{where}: unknown product")
        _pattern(image["sha256"], SHA256, f"{where}.sha256")
        if image["sha256"] in hashes:
            raise DatasetError(f"{where}: duplicate file hash")
        hashes.add(image["sha256"])
        target = _image_path(root, image["image_path"])
        if str(target).casefold() in paths:
            raise DatasetError(f"{where}: duplicate image path")
        paths.add(str(target).casefold())
        _tags(image["languages"], LANGUAGES, f"{where}.languages")
        _tags(image["scripts"], SCRIPTS, f"{where}.scripts")
        _tags(image["conditions"], CONDITIONS, f"{where}.conditions")
        for key in ("ground_truth", "ingredients", "declared_allergens", "precautionary_allergens"):
            _reading(image[key], f"{where}.{key}")
        _nutrition(image, where)
        _regions(image, where)
        _choice(image["review_status"], {"draft", "reviewed"}, f"{where}.review_status")
        _choice(image["origin"], {"photo", "synthetic", "derived"}, f"{where}.origin")
        source = image["source_image_id"]
        if image["origin"] == "derived":
            _pattern(source, ID, f"{where}.source_image_id")
            original = images.get(source)
            if not original or original.get("origin") not in ("photo", "synthetic") or original.get("product_id") != product:
                raise DatasetError(f"{where}: derivative must reference an original of the same product")
        elif source is not None:
            raise DatasetError(f"{where}: original image must have a null source_image_id")
        permission = permissions.get(rights_id)
        if not permission or permission["image_id"] != image_id or permission["sha256"] != image["sha256"]:
            raise DatasetError(f"{where}: missing or mismatched rights record")
        if not permission["may_evaluate"]:
            raise DatasetError(f"{where}: rights do not permit evaluation")
        if verify_files:
            if not target.is_file():
                raise DatasetError(f"{where}: expected an existing regular image file")
            with target.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != image["sha256"]:
                    raise DatasetError(f"{where}: actual file SHA-256 differs from annotation")
        used_rights.add(rights_id)
        used_products.add(product)
    if used_products != catalog.keys() or used_rights != permissions.keys():
        raise DatasetError("Unused product or rights records")
    for image_id, image in images.items():
        if image["origin"] == "derived" and permissions[image["rights_id"]]["may_redistribute"]:
            original = images[image["source_image_id"]]
            if not permissions[original["rights_id"]]["may_redistribute"]:
                raise DatasetError(f"image {image_id}: derivative cannot exceed original redistribution permission")
    return Dataset(catalog, images, permissions)
