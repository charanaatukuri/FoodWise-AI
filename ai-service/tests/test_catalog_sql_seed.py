import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from ingredients.catalog import _normalize_name, load_catalog
from ingredients.catalog_sql import render_seed

_ROOT = Path(__file__).resolve().parents[2]
# V4 is immutable, so it is checked against the snapshot it was generated from.
_JSON = _ROOT / "ai-service/tests/fixtures/catalog_1_1_0.json"
_MIGRATIONS = _ROOT / "backend/src/main/resources/db/migration"
_DDL = _MIGRATIONS / "V3__create_ingredient_knowledge.sql"
_SEED = _MIGRATIONS / "V4__seed_ingredient_catalog_1_1_0.sql"
_VERSION = "1.1.0"


def _sqlite_sql(path):
    sql = path.read_text(encoding="utf-8")
    sql = re.sub(r" ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_(?:ai_ci|bin)", "", sql)
    return sql.replace(" COLLATE utf8mb4_0900_ai_ci", "").replace("START TRANSACTION;", "BEGIN TRANSACTION;")


@pytest.fixture
def database():
    # Exercise the relational constraints and seed without starting a database service.
    # SQLite does not validate MySQL storage options, privilege checks or Flyway behavior.
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.execute("PRAGMA foreign_keys = ON")
        for name in ("V1__create_languages.sql", "V2__seed_languages.sql"):
            connection.executescript(_sqlite_sql(_MIGRATIONS / name))
        connection.executescript(_sqlite_sql(_DDL))
        connection.executescript(_sqlite_sql(_SEED))
        yield connection


def test_seed_matches_catalog_and_mysql_uses_exact_match_collation():
    assert _SEED.read_text(encoding="utf-8") == render_seed(load_catalog(_JSON))
    ddl = _DDL.read_text(encoding="utf-8")
    assert ddl.count("ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin") == 8
    assert "locale VARCHAR(10) COLLATE utf8mb4_0900_ai_ci" in ddl


def test_seed_round_trips_every_catalog_value_and_evidence_link(database):
    raw = json.loads(_JSON.read_text(encoding="utf-8"))
    catalog = load_catalog(_JSON)
    assert database.execute("SELECT * FROM ingredient_catalogs").fetchall() == [
        (raw["catalog_version"], raw["schema_version"], raw["reviewed_on"]),
    ]
    assert database.execute("SELECT * FROM ingredient_identities ORDER BY sort_order").fetchall() == [
        (_VERSION, row["id"], row["canonical_name"], _normalize_name(row["canonical_name"]), order)
        for order, row in enumerate(raw["records"], 1)
    ]
    assert set(database.execute("SELECT * FROM ingredient_aliases")) == {
        (_VERSION, row["id"], locale, alias, _normalize_name(alias), order)
        for row in raw["records"] for locale, aliases in row["aliases"].items()
        for order, alias in enumerate(aliases, 1)
    }
    assert set(database.execute("SELECT * FROM ingredient_additive_codes")) == {
        (_VERSION, code.scheme, code.number, code.suffix or "", record.id, order)
        for record in catalog.records for order, code in enumerate(record.codes, 1)
    }
    assert set(database.execute("SELECT * FROM ingredient_function_categories")) == {
        (category,) for row in raw["records"] for category in row["functional_categories"]
    }
    assert set(database.execute("SELECT * FROM ingredient_category_links")) == {
        (_VERSION, row["id"], category, order)
        for row in raw["records"] for order, category in enumerate(row["functional_categories"], 1)
    }
    assert database.execute("SELECT * FROM ingredient_sources ORDER BY source_id").fetchall() == [
        (_VERSION, source["id"], source["publisher"], source["title"], source["url"], source["jurisdiction"],
         source["version_or_date"], source["locator"], source["evidence_limitations"])
        for source in sorted(raw["sources"], key=lambda source: source["id"])
    ]
    assert set(database.execute("SELECT * FROM ingredient_evidence_links")) == {
        (_VERSION, row["id"], source, order)
        for row in raw["records"] for order, source in enumerate(row["source_ids"], 1)
    }
    assert database.execute("SELECT COUNT(*) FROM ingredient_identities").fetchone() == (50,)
    assert database.execute("SELECT COUNT(*) FROM ingredient_sources").fetchone() == (14,)
    assert database.execute("SELECT code, native_name FROM languages ORDER BY sort_order").fetchall() == [
        ("en", "English"), ("te", "తెలుగు"), ("hi", "हिन्दी"),
    ]


def test_schema_allows_ambiguous_names_but_rejects_duplicate_codes_and_orphan_evidence(database):
    insert_alias = "INSERT INTO ingredient_aliases VALUES (?, ?, ?, ?, ?, ?)"
    identities = ("sodium_carbonate", "sodium_hydrogen_carbonate")
    for identity in identities:
        database.execute(insert_alias, (_VERSION, identity, "en", "Shared alias", "shared alias", 99))
    assert database.execute(
        "SELECT ingredient_id FROM ingredient_aliases WHERE name_key = ? ORDER BY ingredient_id", ("shared alias",),
    ).fetchall() == [(identity,) for identity in identities]
    with pytest.raises(sqlite3.IntegrityError):
        database.execute(insert_alias, (_VERSION, identities[0], "en", "SHARED ALIAS", "shared alias", 100))
    with pytest.raises(sqlite3.IntegrityError):
        database.execute("INSERT INTO ingredient_additive_codes VALUES (?, ?, ?, ?, ?, ?)",
                         (_VERSION, "INS", "500", "(ii)", identities[0], 99))
    with pytest.raises(sqlite3.IntegrityError):
        database.execute("INSERT INTO ingredient_evidence_links VALUES (?, ?, ?, ?)",
                         (_VERSION, identities[0], "absent_source", 99))
