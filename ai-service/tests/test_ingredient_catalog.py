import json
from pathlib import Path

import pytest

from ingredients import CatalogValidationError, load_catalog, parse_ingredients

_SHIPPED = Path(__file__).resolve().parents[1] / "ingredients" / "catalog_v1.json"


@pytest.fixture(scope="module")
def catalog():
    return load_catalog()


@pytest.fixture
def data():
    return json.loads(_SHIPPED.read_text(encoding="utf-8"))


def _save(tmp_path, data):
    path = tmp_path / "synthetic_catalog_test.json"
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return path


@pytest.mark.parametrize(("name", "identifier"), [
    ("  CITRIC   ACID ", "citric_acid"),
    ("Ｃｉｔｒｉｃ acid", "citric_acid"),
    ("సిట్రిక్ ఆమ్లం", "citric_acid"),
    ("सिट्रिक अम्ल", "citric_acid"),
    ("l‑ascorbic acid", "l_ascorbic_acid"),
    ("soda ash", "sodium_carbonate"),
    ("బేకింగ్ సోడా", "sodium_hydrogen_carbonate"),
    ("सोडियम बाइकार्बोनेट", "sodium_hydrogen_carbonate"),
])
def test_exact_normalized_names_across_languages(catalog, name, identifier):
    result = catalog.lookup_name(name)
    assert result.status == "matched"
    assert result.record.id == identifier


@pytest.mark.parametrize(("query", "identifier"), [
    ("e330", "citric_acid"),
    ("INS 300", "l_ascorbic_acid"),
    ("E-300", "l_ascorbic_acid"),
    ("ＩＮＳ ５００（ ii ）", "sodium_hydrogen_carbonate"),
    ("e 500 (II)", "sodium_hydrogen_carbonate"),
    ("INS 500(i)", "sodium_carbonate"),
    ("INS 100(i)", "curcumin"),
    ("E 100", "curcumin"),
    ("INS 322(i)", "lecithin"),
    ("INS 322", "lecithin"),
    ("INS 503(ii)", "ammonium_hydrogen_carbonate"),
    ("INS 450(i)", "disodium_diphosphate"),
    ("INS 627", "disodium_guanylate"),
    ("INS 631", "disodium_inosinate"),
    ("INS 551", "silicon_dioxide"),
    ("INS 1422", "acetylated_distarch_adipate"),
    ("INS 1442", "hydroxypropyl_distarch_phosphate"),
    ("INS 150d", "sulphite_ammonia_caramel"),
    ("INS 160a", "carotenes"),
    ("INS 160c", "paprika_extract"),
    ("INS 220", "sulphur_dioxide"),
    ("INS 223", "sodium_metabisulphite"),
    ("INS 225", "potassium_sulphite"),
    ("E 226", "calcium_sulphite"),
])
def test_exact_code_lookup_keeps_suffix_identity(catalog, query, identifier):
    result = catalog.lookup_code(query)
    assert result.status == "matched"
    assert result.record.id == identifier


def test_lookup_accepts_existing_parser_code_without_parsing_a_name(catalog):
    label = parse_ingredients("Ingredients: raising agent INS 500(ii)")
    code, = label.ingredients[0].additive_codes
    assert catalog.lookup_code(code).record.id == "sodium_hydrogen_carbonate"
    assert catalog.lookup_name(code.original_text).status == "unknown"


@pytest.mark.parametrize("query", ["E500", "INS 500(iii)", "E150b", "INS 999", "INS 100", "INS 503", "INS 450", "INS 226"])
def test_no_fallback_to_related_code_or_subtype(catalog, query):
    assert catalog.lookup_code(query).status == "unknown"


@pytest.mark.parametrize("query", ["500(ii)", "E--330", "contains E 330", "E 500(ii) extra", ""])
def test_invalid_code_is_distinct_from_unknown(catalog, query):
    result = catalog.lookup_code(query)
    assert result.status == "invalid"
    assert result.record is None


def test_exact_name_never_matches_partial_or_similar_ingredients(catalog):
    for name in ("citric", "citric acids", "citirc acid", "baking powder"):
        assert catalog.lookup_name(name).status == "unknown"
    assert catalog.lookup_name(" " * 257).status == "invalid"


def test_ambiguous_alias_keeps_all_candidates_without_picking_one(tmp_path, data):
    # Synthetic alias collision for testing only.
    for record in data["records"]:
        if record["id"] not in {"sodium_carbonate", "sodium_hydrogen_carbonate"}:
            continue
        record["aliases"]["en"].append("synthetic carbonate alias")
    catalog = load_catalog(_save(tmp_path, data))
    result = catalog.lookup_name("Synthetic Carbonate Alias")
    assert result.status == "ambiguous"
    assert result.record is None
    assert [record.id for record in result.matches] == ["sodium_carbonate", "sodium_hydrogen_carbonate"]


def test_synthetic_letter_suffixes_are_distinct(tmp_path, data):
    # Synthetic bindings verify normalization and do not assert real-world code identities.
    data["records"][0]["codes"] = ["E 999a"]
    data["records"][1]["codes"] = ["E 999b"]
    catalog = load_catalog(_save(tmp_path, data))
    assert catalog.lookup_code("e999A").record.id == "l_ascorbic_acid"
    assert catalog.lookup_code("E999b").record.id == "citric_acid"
    assert catalog.lookup_code("E999").status == "unknown"


def test_version_and_source_evidence_are_exposed(catalog):
    assert (catalog.schema_version, catalog.catalog_version) == (1, "1.3.1")
    assert catalog.reviewed_on.isoformat() == "2026-12-18"
    record = catalog.lookup_code("INS 500(ii)").record
    assert {source.jurisdiction for source in record.sources} == {"India", "European Union", "International"}
    assert all(source.url.startswith("https://") and source.version_or_date and source.evidence_limitations
               for source in record.sources)
    assert not hasattr(record, "regulatory_status")
    assert not hasattr(record, "allergens")
    with pytest.raises(TypeError):
        record.aliases["en"] = ()


def test_expanded_catalog_has_exact_coverage_and_resolvable_evidence(catalog):
    assert len(catalog.records) == 101
    additives = [record for record in catalog.records if record.codes]
    assert len(additives) == 58
    assert {category for record in additives for category in record.functional_categories} == {
        "acidity_regulator", "anticaking_agent", "antioxidant", "colour", "emulsifier", "flavour_enhancer",
        "preservative", "raising_agent", "stabilizer", "sweetener", "thickener",
    }
    for record in catalog.records:
        assert record.sources and all(source.locator and source.evidence_limitations for source in record.sources)
        assert record.aliases["te"] and record.aliases["hi"]
        assert catalog.lookup_name(record.canonical_name).record is record
        for name in (alias for group in record.aliases.values() for alias in group):
            assert catalog.lookup_name(name).record is record
        for code in record.codes:
            assert catalog.lookup_code(f"{code.scheme} {code.number}{code.suffix or ''}").record is record
        if not record.codes:
            assert record.functional_categories == ()
            assert all(source.jurisdiction == "India" for source in record.sources)


@pytest.mark.parametrize(("target", "key", "value", "message"), [
    ("catalog", "schema_version", True, "schema version"),
    ("catalog", "catalog_version", "draft", "catalog version"),
    ("catalog", "reviewed_on", "2026-02-30", "ISO calendar date"),
    ("record", "id", "bad id", "identifier"),
    ("record", "id", "citric_acid", "Duplicate ingredient"),
    ("record", "canonical_name", " CITRIC  ACID ", "Duplicate ingredient"),
    ("record", "aliases", {"en": ["ASCORBIC ACID", "Ascorbic acid"], "te": [], "hi": []}, "duplicate normalized"),
    ("record", "aliases", {"en": [], "hi": []}, "missing or unexpected"),
    ("record", "codes", ["INS 300", "INS-300"], "invalid or duplicate"),
    ("record", "codes", ["E330"], "Duplicate additive code"),
    ("record", "codes", ["E999(ii) extra"], "invalid or duplicate"),
    ("record", "source_ids", ["unregistered"], "unknown reference"),
    ("record", "functional_categories", ["unknown"], "unknown category"),
    ("record", "regulatory_status", "approved", "unexpected fields"),
    ("source", "id", "fssai_appendix_c", "Duplicate source ID"),
    ("source", "url", "http://example.invalid/reference", "HTTPS"),
    ("source", "url", "https://user@example.invalid/reference", "HTTPS"),
    ("source", "evidence_limitations", "", "non-empty text"),
])
def test_schema_and_duplicate_validation(tmp_path, data, target, key, value, message):
    selected = {"catalog": data, "record": data["records"][0], "source": data["sources"][0]}[target]
    selected[key] = value
    with pytest.raises(CatalogValidationError, match=message):
        load_catalog(_save(tmp_path, data))


@pytest.mark.parametrize(("raw", "message"), [
    (b'{"schema_version": 1, "schema_version": 1}', "Duplicate JSON field"),
    (b"\xff", "valid UTF-8 JSON"),
    (b" " * (256 * 1024 + 1), "size limit"),
])
def test_rejects_corrupt_duplicate_and_oversize_documents(tmp_path, raw, message):
    path = tmp_path / "synthetic_invalid.json"
    path.write_bytes(raw)
    with pytest.raises(CatalogValidationError, match=message):
        load_catalog(path)
