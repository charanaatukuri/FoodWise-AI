"""Write an Open Food Facts record as label text, so the normal analyzer reads it like any other label.

Volunteers type these records. Values that cannot be right are left out and reported, never corrected.
"""

import html
import re
import unicodedata
from collections.abc import Mapping
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from ingredients.parser import MAX_TEXT_LENGTH

_MAX_NAME = 160
_PLACES = Decimal("0.0001")
# Names that the allergen parser knows. Other tags are passed on as printed words.
_ALLERGENS = {
    "nuts": "tree nuts", "sesame-seeds": "sesame", "sulphur-dioxide-and-sulphites": "sulphites",
}
_NO_ALLERGEN = {"", "none", "no", "unknown"}
# Open Food Facts key, name on our label, unit.
_NUTRIENTS = (
    ("energy-kcal", "Energy", "kcal"), ("proteins", "Protein", "g"), ("carbohydrates", "Carbohydrates", "g"),
    ("sugars", "Sugars", "g"), ("fat", "Fat", "g"), ("saturated-fat", "Saturated fat", "g"),
    ("fiber", "Dietary fibre", "g"), ("salt", "Salt", "g"), ("sodium", "Sodium", "g"),
)
_KEYS = {
    "energy-kcal": "energy", "proteins": "protein", "carbohydrates": "carbohydrates", "sugars": "sugars", "fat": "fat",
    "saturated-fat": "saturated_fat", "fiber": "fibre", "salt": "salt", "sodium": "sodium",
}
_MAX_KCAL = Decimal(950)
_QUANTITY_UNIT = re.compile(r"\d\s*(ml|cl|l|litres?|liters?|g|gm|gms|grams?|kg)\b", re.IGNORECASE)
_INGREDIENTS_HEADING = re.compile(r"(?<!\w)ingredients?\s*:", re.IGNORECASE)
_SALT = re.compile(r"(?<!\w)salt(?!\w)", re.IGNORECASE)


@dataclass(frozen=True)
class Product:
    barcode: str
    name: str | None
    brands: str | None
    quantity: str | None
    label_text: str
    # Parts that the record does not have: "ingredients", "nutrition".
    missing: tuple[str, ...]
    # Nutrients whose recorded value cannot be right.
    omitted: tuple[str, ...]


def _line(value: object, limit: int = _MAX_NAME) -> str | None:
    if not isinstance(value, str):
        return None
    text = "".join(" " if unicodedata.category(ch)[0] in "CZ" and ch not in "\u200c\u200d" else ch
                   for ch in html.unescape(value))
    return " ".join(text.split())[:limit].strip() or None


def _ingredients(record: Mapping[str, object]) -> str | None:
    for key in ("ingredients_text_en", "ingredients_text"):
        value = record.get(key)
        if not isinstance(value, str):
            continue
        # Underscores mark allergens in Open Food Facts. They are not printed on the pack.
        lines = (_line(line, MAX_TEXT_LENGTH) for line in html.unescape(value).replace("_", "").splitlines())
        text = "\n".join(line for line in lines if line)
        if re.search(r"[^\W\d]{3}", text) and len(text) <= MAX_TEXT_LENGTH // 2:
            return text
    return None


def _tags(value: object) -> list[str]:
    names = []
    for tag in value if isinstance(value, list) else []:
        if not isinstance(tag, str):
            continue
        key = tag.rsplit(":", 1)[-1].strip().lower()
        name = _ALLERGENS.get(key) or " ".join(re.sub(r"[^\w\s]|_", " ", key).split())[:60]
        if key not in _NO_ALLERGEN and name and name not in names:
            names.append(name)
    return names[:40]


def _number(value: object) -> Decimal | None:
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        return None
    try:
        number = Decimal(str(value).strip())
    except InvalidOperation:
        return None
    return number if number.is_finite() and abs(number) < 1_000_000 else None


def _plain(number: Decimal) -> str:
    text = format(number.quantize(_PLACES), "f")
    return text.rstrip("0").rstrip(".")


def _unit(record: Mapping[str, object]) -> str | None:
    """g or ml. Open Food Facts calls both "100g", so the pack quantity decides."""
    unit = str(record.get("product_quantity_unit") or "").strip().lower()
    if unit in {"g", "ml"}:
        return unit
    found = _QUANTITY_UNIT.search(str(record.get("quantity") or ""))
    if not found:
        return None
    return "ml" if found[1].lower()[0] in "mcl" else "g"


def _nutrition(record: Mapping[str, object], ingredients: str | None) -> tuple[list[str], list[str]]:
    values = record.get("nutriments")
    values = values if isinstance(values, Mapping) else {}
    found = {key: number for key, _, _ in _NUTRIENTS if (number := _number(values.get(f"{key}_100g"))) is not None}
    wrong = {key for key, number in found.items() if not 0 <= number <= (_MAX_KCAL if key == "energy-kcal" else 100)}
    energy = found.get("energy-kcal")
    parts = [found.get(key) for key in ("fat", "carbohydrates", "proteins")]
    if energy is not None and None not in parts and not wrong & {"fat", "carbohydrates", "proteins"}:
        # 9, 4 and 4 kcal per gram. Only a value far below that, such as 3.4 kcal for a biscuit, is rejected.
        estimate = 9 * parts[0] + 4 * parts[1] + 4 * parts[2]
        if estimate >= 100 and energy < estimate / 2:
            wrong.add("energy-kcal")
    if ingredients and _SALT.search(ingredients):
        # "0 g salt" in a food that lists salt would be rated low.
        wrong |= {key for key in ("salt", "sodium") if found.get(key) == 0}
    rows = []
    for key, name, unit in _NUTRIENTS:
        if key not in found or key in wrong:
            continue
        modifier = values.get(f"{key}_modifier")
        sign = modifier if modifier in {"<", ">", "<=", ">=", "≤", "≥", "~"} else ""
        rows.append(f"{name} {sign}{_plain(found[key])} {unit}")
    return rows, [_KEYS[key] for key, _, _ in _NUTRIENTS if key in wrong]


def to_product(barcode: str, record: Mapping[str, object]) -> Product:
    ingredients = _ingredients(record)
    rows, omitted = _nutrition(record, ingredients)
    contains = _tags(record.get("allergens_tags"))
    traces = [name for name in _tags(record.get("traces_tags")) if name not in contains]
    unit = _unit(record)

    lines = []
    if ingredients:
        lines.append(ingredients if _INGREDIENTS_HEADING.search(ingredients) else f"Ingredients: {ingredients}")
    # No line is written for an empty list, because "not recorded" does not mean "none".
    if contains:
        lines.append("Allergens: " + ", ".join(contains))
    if traces:
        lines.append("May contain " + ", ".join(traces))
    if rows:
        lines += ["Nutrition information" + (f": per 100 {unit}" if unit else ""), *rows]
    net = _number(record.get("product_quantity"))
    if lines and net is not None and net > 0 and str(record.get("product_quantity_unit") or "").lower() in {"g", "ml"}:
        lines.append(f"Net quantity: {_plain(net)} {unit}")
    return Product(
        barcode, _line(record.get("product_name_en")) or _line(record.get("product_name")), _line(record.get("brands")),
        _line(record.get("quantity"), 60), "\n".join(lines),
        tuple(name for name, value in (("ingredients", ingredients), ("nutrition", rows)) if not value), tuple(omitted),
    )
