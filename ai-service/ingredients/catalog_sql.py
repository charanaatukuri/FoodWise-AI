"""Render the immutable catalog 1.1.0 MySQL seed from a frozen JSON snapshot."""

import argparse
from dataclasses import astuple
from pathlib import Path
from typing import Iterable

from .catalog import IngredientCatalog, _normalize_name, load_catalog


def _literal(value: str | int) -> str:
    if isinstance(value, int):
        return str(value)
    if "\\" in value:
        raise ValueError("Backslashes require explicit MySQL SQL-mode handling")
    return "'" + value.replace("'", "''") + "'"


def _insert(table: str, columns: str, rows: Iterable[tuple[str | int, ...]]) -> str:
    values = [f"    ({', '.join(map(_literal, row))})" for row in rows]
    return f"INSERT INTO {table} ({columns}) VALUES\n" + ",\n".join(values) + ";"


def render_seed(catalog: IngredientCatalog) -> str:
    if (catalog.schema_version, catalog.catalog_version) != (1, "1.1.0"):
        raise ValueError("V4 seeds catalog 1.1.0. Use a new migration for later snapshots.")
    version = catalog.catalog_version
    records = catalog.records
    sources = {source.id: source for record in records for source in record.sources}
    categories = sorted({category for record in records for category in record.functional_categories})
    return "\n\n".join([
        "-- Generated from ai-service/ingredients/catalog_v1.json (catalog 1.1.0).",
        "START TRANSACTION;",
        _insert("ingredient_catalogs", "catalog_version, schema_version, reviewed_on",
                [(version, catalog.schema_version, catalog.reviewed_on.isoformat())]),
        _insert("ingredient_identities", "catalog_version, ingredient_id, canonical_name, name_key, sort_order",
                ((version, record.id, record.canonical_name, _normalize_name(record.canonical_name), order)
                 for order, record in enumerate(records, 1))),
        _insert("ingredient_aliases", "catalog_version, ingredient_id, locale, alias_text, name_key, sort_order",
                ((version, record.id, locale, alias, _normalize_name(alias), order)
                 for record in records for locale in ("en", "te", "hi")
                 for order, alias in enumerate(record.aliases[locale], 1))),
        _insert("ingredient_additive_codes", "catalog_version, scheme, code_number, code_suffix, ingredient_id, sort_order",
                ((version, code.scheme, code.number, code.suffix or "", record.id, order)
                 for record in records for order, code in enumerate(record.codes, 1))),
        _insert("ingredient_function_categories", "category_code", ((category,) for category in categories)),
        _insert("ingredient_category_links", "catalog_version, ingredient_id, category_code, sort_order",
                ((version, record.id, category, order) for record in records
                 for order, category in enumerate(record.functional_categories, 1))),
        _insert("ingredient_sources",
                "catalog_version, source_id, publisher, title, url, jurisdiction, version_or_date, locator, evidence_limitations",
                ((version, *astuple(sources[source_id])) for source_id in sorted(sources))),
        _insert("ingredient_evidence_links", "catalog_version, ingredient_id, source_id, sort_order",
                ((version, record.id, source.id, order) for record in records
                 for order, source in enumerate(record.sources, 1))),
        "COMMIT;",
    ]) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path, help="Frozen catalog 1.1.0 JSON")
    parser.add_argument("output", type=Path, help="New SQL file to create")
    options = parser.parse_args()
    sql = render_seed(load_catalog(options.catalog))
    with options.output.open("x", encoding="utf-8", newline="\n") as output:
        output.write(sql)
