"""Build the offline "recognised" ingredient file from the Open Food Facts taxonomies.

Run by hand, never by the app:
    python ai-service/scripts/build_off_taxonomy.py [--cache FOLDER]

The output is a derived database under the Open Database License (ODbL) 1.0.
"""

import argparse
import hashlib
import json
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ingredients.catalog import _normalize_name  # noqa: E402

BASE = "https://static.openfoodfacts.org/data/taxonomies/"
# The plain files have no synonyms. The "full" files do.
FILES = ("ingredients.full.json", "additives.full.json")
OUTPUT = Path(__file__).resolve().parents[1] / "ingredients" / "off_taxonomy_v1.json"
MAX_DOWNLOAD = 40 * 1024 * 1024
MAX_OUTPUT = 5 * 1024 * 1024
LANGUAGES = ("en", "hi", "te")
FIELDS = ["id", "names", "synonyms", "parent", "category", "code", "additive_classes", "allergens"]

# The nearest of these ancestors names the category shown to people.
CATEGORIES = {
    "vegetable_oil": "vegetable-oil vegetable-oil-and-fat vegetable-fat palm-oil-and-fat",
    "fat": "oil-and-fat fat oil", "spice": "spice chili-pepper", "herb": "herb", "flour": "flour",
    "cereal": "cereal", "starch": "starch", "pulse": "pulse legume", "nut": "nut tree-nut", "seed": "seed",
    "fruit": "fruit berries", "juice": "juice", "vegetable": "vegetable", "mushroom": "mushroom",
    "seaweed": "algae", "dairy": "dairy milk cheese", "egg": "egg", "fish": "fish",
    "shellfish": "shellfish mollusc crustacean", "meat": "meat poultry",
    "sugar": "added-sugar sugar disaccharide monosaccharide syrup honey", "salt": "salt",
    "condiment": "sauce condiment vinegar", "flavouring": "flavouring", "protein": "protein",
    "fibre": "fiber", "vitamin_mineral": "vitamins minerals", "culture": "ferment microbial-culture yeast",
    "cocoa": "cocoa chocolate", "alcohol": "alcohol", "drink": "tea coffee", "extract": "extract",
    "bread": "bread dough",
}
CATEGORY_OF = {f"en:{name}": key for key, names in CATEGORIES.items() for name in names.split()}
CLASSES = {
    "stabiliser": "stabilizer", "flavour-enhancer": "flavour_enhancer", "propellent-gas": "propellant_gas",
    **{name: name for name in ("emulsifier", "thickener", "sequestrant", "humectant", "colour", "preservative",
                               "antioxidant", "carrier", "sweetener", "coagulant")},
}
# A class printed on its own, such as "emulsifier", is shown as that class.
HEADINGS = {**CLASSES, "acidity-regulator": "acidity_regulator", "raising-agent": "raising_agent",
            "anti-caking-agent": "anticaking_agent"}
ALLERGENS = {
    "milk": "milk", "eggs": "egg", "fish": "fish", "soybeans": "soy", "peanuts": "peanut", "nuts": "tree_nuts",
    "gluten": "gluten", "sesame-seeds": "sesame", "mustard": "mustard", "celery": "celery", "lupin": "lupin",
    "molluscs": "mollusc", "crustaceans": "crustacean", "sulphur-dioxide-and-sulphites": "sulphite",
}
# The app keeps narrower keys for some sources, so a wheat product is reported as wheat.
NARROWER = {
    "gluten": {"en:wheat": "wheat", "en:rye": "rye", "en:barley": "barley", "en:oat": "oats", "en:spelt": "spelt"},
    "tree_nuts": {"en:almond": "almond", "en:cashew": "cashew"},
}
# Reviewed corrections. "Seasoning" is listed upstream as a synonym of "coating".
SYNONYMS_REMOVED = {"en:coating": {"seasoning", "seasonings"}}
# Common Indian label names for entries that already exist upstream.
SYNONYMS_ADDED = {
    "en:coriander": ["dhaniya"], "en:chili-pepper": ["mirchi"], "en:fennel-seed": ["saunf"],
    "en:fenugreek": ["methi"], "en:fenugreek-leaf": ["kasuri methi"], "en:sesame-seeds": ["til"],
    "en:asafoetida": ["compounded asafoetida", "compounded hing", "hing powder", "asafoetida powder"],
    "en:vegetable": ["dehydrated vegetable", "dehydrated vegetables"],
}
EXTRA = [["fw:seasoning", {"en": "seasoning", "hi": "मसाला मिश्रण", "te": "మసాలా మిశ్రమం"}, ["seasonings"],
          None, "condiment", None, [], []]]
IMITATION = re.compile(r"\b(?:vegan|substitutes?|alternative|imitation|plant[- ]based)\b", re.I)
IS_CODE = re.compile(r"(?:e|ins)?[\s-]*\d{3,4}[a-z]{0,4}", re.I)


def fetch(name: str, cache: Path | None) -> bytes:
    if cache and (path := cache / name).is_file():
        return path.read_bytes()
    request = urllib.request.Request(BASE + name, headers={"User-Agent": "ingredient-taxonomy-build/1.0"})
    with urllib.request.urlopen(request, timeout=180) as response:
        data = response.read(MAX_DOWNLOAD + 1)
    if len(data) > MAX_DOWNLOAD:
        raise SystemExit(f"{name} is larger than expected")
    return data


def ancestry(key: str, taxonomy: dict) -> list[str]:
    """The entry itself, then its ancestors from nearest to farthest."""
    found = [key]
    for item in found:
        found.extend(p for p in taxonomy.get(item, {}).get("parents", []) if p not in found)
    return found


def allergens_of(name: str, line: list[str], taxonomy: dict) -> list[str]:
    imitation = bool(IMITATION.search(name))
    result = set()
    for item in line:
        # A vegan or substitute product keeps only a tag of its own.
        if imitation and item != line[0]:
            break
        for field in ("allergens", "likely_allergens"):
            for tag in taxonomy[item].get(field, {}).get("en", "").split(",") if item in taxonomy else ():
                if key := ALLERGENS.get(tag.strip().removeprefix("en:")):
                    # Some entries, such as wheat starch, name the source without listing it as a parent.
                    narrow = {short for parent, short in NARROWER.get(key, {}).items()
                              if parent in line or re.search(rf"\b{short.removesuffix('s')}s?\b", name, re.I)}
                    result |= narrow or {key}
    if re.search(r"\bgluten[- ]free\b", name, re.I):
        result -= {"gluten", *NARROWER["gluten"].values()}
    return sorted(result)


def build(ingredients: dict, additives: dict) -> list[list]:
    entries = []
    for key, value in sorted(({**additives, **ingredients}).items()):
        if "en" not in value.get("name", {}):
            continue
        additive = additives.get(key)
        if key not in ingredients and not additive.get("e_number"):
            continue  # Additive class headings, such as "colour".
        coded = bool(additive and additive.get("e_number"))
        linked = any(field in value for field in ("wikidata", "ciqual_food_code", "usda_fdc_code", "allergens"))
        if not (coded or key.removeprefix("en:") in HEADINGS or value.get("parents") or value.get("children") or linked):
            continue  # Loose words such as "wholemeal" or "grey" that name no food.
        merged = {**(additive or {}), **value}
        line = ancestry(key, ingredients)
        names, synonyms = {}, {}
        for language in LANGUAGES:
            options = [value["name"].get(language, "")]
            for source in (value, additive or {}):
                options += source.get("synonyms", {}).get(language, [])
            # "E471 - Mono- and diglycerides" becomes "Mono- and diglycerides".
            options = [re.sub(r"^E\d{3,4}[a-z]{0,4}\s*-\s*", "", text, flags=re.I).strip() for text in options]
            removed = SYNONYMS_REMOVED.get(key, set())
            options = [text for text in options if text and len(text) <= 120 and _normalize_name(text) not in removed
                       and not IS_CODE.fullmatch(text)]
            if options:
                names[language] = options[0]
                synonyms.update({_normalize_name(text): None for text in options[1:]})
        if "en" not in names:
            continue
        synonyms.update(dict.fromkeys(SYNONYMS_ADDED.get(key, ())))
        for text in names.values():
            synonyms.pop(_normalize_name(text), None)
        classes = [CLASSES[item] for raw in merged.get("additives_classes", {}).get("en", "").split(",")
                   if (item := raw.strip().removeprefix("en:")) in CLASSES]
        parent = next((ingredients[p]["name"]["en"] for p in line[1:] if "en" in ingredients.get(p, {}).get("name", {})), None)
        category = "additive" if coded else next((CATEGORY_OF[p] for p in line if p in CATEGORY_OF), "other")
        if heading := HEADINGS.get(key.removeprefix("en:")):
            category, classes = "additive", [heading]
        code = key.removeprefix("en:e") if coded and re.fullmatch(r"en:e\d{3,4}[a-z]{0,4}", key) else None
        entries.append([key, names, list(synonyms), parent, category, code, list(dict.fromkeys(classes)),
                        allergens_of(names["en"], line, ingredients)])
    if missing := SYNONYMS_ADDED.keys() - {entry[0] for entry in entries}:
        raise SystemExit(f"Entries for added names are missing upstream: {sorted(missing)}")
    return entries + EXTRA


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument("--cache", type=Path, help="folder with already downloaded files")
    cache = options.parse_args().cache
    raw = {name: fetch(name, cache) for name in FILES}
    entries = build(*(json.loads(raw[name]) for name in FILES))
    head = {
        "schema_version": 1, "attribution": "Ingredient names from Open Food Facts, ODbL",
        "licence": "Open Database License (ODbL) 1.0", "licence_url": "https://opendatacommons.org/licenses/odbl/1-0/",
        "built_on": date.today().isoformat(),
        "sources": [{"url": BASE + name, "sha256": hashlib.sha256(raw[name]).hexdigest()} for name in FILES],
        "fields": FIELDS,
    }
    # One entry per line keeps later updates reviewable.
    lines = ",\n".join(json.dumps(entry, ensure_ascii=False, separators=(",", ":")) for entry in entries)
    text = json.dumps(head, ensure_ascii=False, indent=1)[:-2] + ',\n "entries": [\n' + lines + "\n]}\n"
    json.loads(text)
    data = text.encode("utf-8")
    if len(data) > MAX_OUTPUT:
        raise SystemExit("The filtered file is over 5 MB")
    OUTPUT.write_bytes(data)
    print(f"{len(entries)} entries, {len(data) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
