from dataclasses import FrozenInstanceError
from urllib.parse import urlsplit

import pytest

from ingredients.catalog import load_catalog
from ingredients.health_knowledge import get_health_knowledge


CURATED_IDS = (
    "white_sugar", "aspartame", "xanthan_gum", "honey", "calcium_propionate",
    "benzoic_acid", "sodium_benzoate", "sorbic_acid", "potassium_sorbate", "sodium_nitrite",
    "tartrazine", "sunset_yellow_fcf", "ponceau_4r", "allura_red_ac", "acesulfame_potassium",
    "sucralose", "erythritol", "lecithin", "monosodium_glutamate",
    "l_ascorbic_acid", "citric_acid", "sodium_carbonate", "sodium_hydrogen_carbonate",
    "wheat_flour_atta", "refined_wheat_flour", "semolina", "cane_jaggery", "turmeric", "ginger",
    "curcumin", "carmoisine", "brilliant_blue_fcf", "plain_caramel", "xylitol",
    "polysorbate_80", "mono_and_diglycerides", "sodium_alginate", "carrageenan",
    "locust_bean_gum", "guar_gum", "tertiary_butylhydroquinone", "butylated_hydroxyanisole",
    "butylated_hydroxytoluene", "lactic_acid", "malic_acid", "phosphoric_acid",
    "salt", "iodised_salt", "black_salt", "milk_solids", "milk_powder", "whey_powder", "butter", "ghee",
    "cheese_powder", "edible_vegetable_oil", "palm_oil", "palmolein", "sunflower_oil", "groundnut_oil",
    "rice_flour", "maize_starch", "potato", "peanut", "cashew", "almond", "cocoa_solids", "liquid_glucose",
    "invert_sugar", "dextrose", "maltodextrin", "onion_powder", "garlic_powder", "red_chilli_powder",
    "spices_condiments", "ammonium_hydrogen_carbonate", "disodium_diphosphate", "disodium_guanylate",
    "disodium_inosinate", "silicon_dioxide", "acetylated_distarch_adipate", "hydroxypropyl_distarch_phosphate",
    "sulphite_ammonia_caramel", "carotenes", "paprika_extract", "sulphur_dioxide", "sodium_sulphite",
    "sodium_hydrogen_sulphite", "sodium_metabisulphite", "potassium_metabisulphite", "potassium_sulphite",
    "calcium_sulphite", "calcium_hydrogen_sulphite", "potassium_hydrogen_sulphite",
)
# These explain what the ingredient is. No reviewed source supports a health statement.
PURPOSE_ONLY_IDS = {
    "milk_solids", "milk_powder", "whey_powder", "edible_vegetable_oil", "groundnut_oil", "rice_flour",
    "maize_starch", "potato", "peanut", "cashew", "almond", "cocoa_solids", "maltodextrin", "onion_powder",
    "garlic_powder", "red_chilli_powder", "spices_condiments",
}
UNASSESSED_IDS = {
    "pectins",
    "besan", "black_pepper", "coriander_seed", "cumin", "nature_identical_flavouring", "added_flavours",
}


@pytest.mark.parametrize("ingredient_id", CURATED_IDS)
def test_profiles_use_exact_catalog_ids_and_have_complete_localized_evidence(ingredient_id):
    catalog = load_catalog()
    assert ingredient_id in {record.id for record in catalog.records}
    localized = [get_health_knowledge(ingredient_id, locale) for locale in ("en", "te", "hi")]
    english, telugu, hindi = localized
    for result in localized:
        assert result.status == "available"
        assert result.ingredient_id == ingredient_id
        assert (result.schema_version, result.knowledge_version) == (1, "1.3.0")
        assert result.ingredient_catalog_version == catalog.catalog_version
        assert result.reviewed_on >= catalog.reviewed_on
        topics = {finding.topic for finding in result.findings}
        assert "purpose" in topics
        context = topics & {"health_effect", "exposure", "consumption_context"}
        assert bool(context) != (ingredient_id in PURPOSE_ONLY_IDS)
        assert result.exposure_note.strip()
        for finding in result.findings:
            assert finding.explanation.strip() and finding.limitations.strip()
            assert finding.sources
            for source in finding.sources:
                url = urlsplit(source.url)
                assert url.scheme == "https" and url.netloc
                assert all((source.publisher, source.title, source.jurisdiction, source.version_or_date,
                            source.locator, source.evidence_limitations))
    for en, te, hi in zip(english.findings, telugu.findings, hindi.findings, strict=True):
        assert en.topic == te.topic == hi.topic
        assert en.evidence_level == te.evidence_level == hi.evidence_level
        assert en.sources == te.sources == hi.sources
        assert any("\u0c00" <= char <= "\u0c7f" for char in te.explanation)
        assert any("\u0900" <= char <= "\u097f" for char in hi.explanation)
        assert len({en.limitations, te.limitations, hi.limitations}) == 3


def test_aspartame_keeps_hazard_risk_and_indian_label_context_separate():
    findings = {item.topic: item for item in get_health_knowledge("aspartame", "en").findings}
    hazard = findings["health_effect"]
    risk = findings["exposure"]
    label = findings["consumption_context"]
    assert hazard.evidence_level == "limited"
    assert "Group 2B" in hazard.explanation and hazard.sources[0].publisher == "WHO IARC"
    assert risk.evidence_level == "scoped_assessment" and risk.sources[0].publisher == "FAO/WHO JECFA"
    assert label.evidence_level == "regulatory_label"
    assert "PKU" in label.explanation and label.sources[0].jurisdiction == "India"


def test_xanthan_keeps_adult_observations_and_evaluated_exposures_scoped():
    findings = {item.topic: item for item in get_health_knowledge("xanthan_gum", "en").findings}
    assert "large repeated intakes" in findings["health_effect"].explanation
    assert findings["health_effect"].evidence_level == "limited"
    assert findings["exposure"].evidence_level == "scoped_assessment"
    assert "exposure it assessed" in findings["exposure"].explanation
    assert {source.version_or_date for source in findings["exposure"].sources} == {"2017", "2023"}


def test_sugar_distinguishes_free_sugar_from_total_label_sugar():
    result = get_health_knowledge("white_sugar", "en")
    context = next(item for item in result.findings if item.topic == "consumption_context")
    assert "total-sugars" in context.limitations
    assert "free sugars" in context.limitations
    assert "individual risk" in result.exposure_note


@pytest.mark.parametrize("ingredient_id", ("", "besan", "White sugar", "INS 951", "not_in_catalog"))
def test_unsupported_ids_attach_no_health_finding(ingredient_id):
    result = get_health_knowledge(ingredient_id, "hi")
    assert result.status == "not_curated"
    assert result.findings == ()
    assert result.ingredient_id == ingredient_id
    assert result.exposure_note


def test_unknown_locale_does_not_silently_fallback():
    with pytest.raises(ValueError, match="Unsupported health knowledge locale"):
        get_health_knowledge("aspartame", "fr")


def test_evidence_is_immutable():
    finding = get_health_knowledge("aspartame", "en").findings[0]
    with pytest.raises(FrozenInstanceError):
        finding.explanation = "unsupported assertion"


def test_full_catalog_coverage_and_gaps_match_the_curated_snapshot():
    records = load_catalog().records
    assert len(records) == 101
    results = [get_health_knowledge(record.id, "en") for record in records]
    assert {result.ingredient_id for result in results if result.status == "available"} == set(CURATED_IDS)
    unassessed = [result for result in results if result.status == "not_curated"]
    assert {result.ingredient_id for result in unassessed} == UNASSESSED_IDS
    assert all(not result.findings for result in unassessed)


def test_group_assessments_are_scoped_and_do_not_cover_nearby_codes():
    for acid, salt in (("benzoic_acid", "sodium_benzoate"), ("sorbic_acid", "potassium_sorbate")):
        acid_findings = get_health_knowledge(acid, "en").findings
        salt_findings = get_health_knowledge(salt, "en").findings
        assert acid_findings[0].explanation != salt_findings[0].explanation
        assert acid_findings[1] == salt_findings[1]
        assert acid_findings[1].evidence_level == "scoped_assessment"
        assert "Indian permissions" in acid_findings[1].limitations
    assert not get_health_knowledge("E 203", "en").findings


def test_sucralose_existing_uses_and_high_heat_have_separate_evidence():
    findings = {item.topic: item for item in get_health_knowledge("sucralose", "en").findings}
    assert findings["exposure"].evidence_level == "scoped_assessment"
    assert "then-authorised" in findings["exposure"].explanation
    assert findings["consumption_context"].evidence_level == "limited"
    assert "high-temperature" in findings["consumption_context"].explanation


def test_erythritol_does_not_equate_observational_association_with_causation():
    findings = {item.topic: item for item in get_health_knowledge("erythritol", "en").findings}
    assert findings["health_effect"].evidence_level == "established"
    assert "diarrhoea" in findings["health_effect"].explanation
    assert findings["exposure"].evidence_level == "limited"
    assert "does not establish a causal effect" in findings["exposure"].limitations


def test_carbonate_forms_keep_separate_identity_and_shared_sodium_context():
    carbonate = get_health_knowledge("sodium_carbonate", "en").findings
    bicarbonate = get_health_knowledge("sodium_hydrogen_carbonate", "en").findings
    assert carbonate[0].sources[0].id != bicarbonate[0].sources[0].id
    assert "baking soda" in bicarbonate[0].explanation
    assert "baking soda" not in carbonate[0].explanation
    assert carbonate[1] == bicarbonate[1]
    assert "does not isolate" in carbonate[1].limitations


def test_culinary_turmeric_does_not_inherit_curcumin_additive_assessment():
    turmeric = get_health_knowledge("turmeric", "en").findings
    curcumin = get_health_knowledge("curcumin", "en").findings
    assert turmeric[1].evidence_level == "limited"
    assert turmeric[1].sources[0].publisher == "NIH NCCIH"
    assert curcumin[1].evidence_level == "scoped_assessment"
    assert curcumin[1].sources[0].publisher == "EFSA"


def test_specific_population_and_uncertainty_are_preserved():
    guar = get_health_knowledge("guar_gum", "en").findings[1]
    assert guar.evidence_level == "limited"
    assert "specified infant and young-child" in guar.explanation
    assert "does not show that harm occurred" in guar.limitations
    phosphoric = get_health_knowledge("phosphoric_acid", "en").findings[1]
    assert "moderately or severely reduced kidney function" in phosphoric.explanation
    nitrite = get_health_knowledge("sodium_nitrite", "en").findings[1]
    assert nitrite.explanation.startswith("At sufficient exposure")


@pytest.mark.parametrize(("locale", "country"), [("en", "India"), ("te", "భారతదేశ"), ("hi", "भारत")])
def test_localized_aspartame_preserves_label_jurisdiction_and_hazard_category(locale, country):
    findings = {item.topic: item for item in get_health_knowledge("aspartame", locale).findings}
    assert "2B" in findings["health_effect"].explanation
    assert "2023" in findings["exposure"].explanation
    warning = findings["consumption_context"]
    assert country in warning.explanation and "PKU" in warning.explanation
    assert warning.sources[0].jurisdiction == "India"


@pytest.mark.parametrize("locale", ("en", "te", "hi"))
def test_separate_infant_scope_is_kept_in_each_locale(locale):
    xanthan = next(f for f in get_health_knowledge("xanthan_gum", locale).findings if f.topic == "exposure")
    assert all(token in xanthan.limitations for token in ("2017", "12", "2023", "16"))
    locust = next(f for f in get_health_knowledge("locust_bean_gum", locale).findings if f.topic == "exposure")
    assert "16" in locust.explanation and "2023" in locust.explanation
    glycerides = next(f for f in get_health_knowledge("mono_and_diglycerides", locale).findings if f.topic == "exposure")
    assert "2017" in glycerides.explanation and "2021" in glycerides.explanation
    assert [source.version_or_date for source in glycerides.sources] == ["2017", "2021"]
