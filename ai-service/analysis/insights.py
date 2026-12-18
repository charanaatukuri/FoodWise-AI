"""Add explanations, ingredient-derived allergens, per 100 values and printed dates to an analysis.

The additions sit inside existing sections, so the public envelope and schema version
stay compatible with the Spring gateway's checks.
"""

from ingredients import recognised_tier
from ingredients.allergen_inference import detect_ingredient_allergens
from ingredients.health_knowledge import Locale, get_health_knowledge
from label_dates import parse_label_dates
from nutrition import calculate_per_hundred

from .engine import AnalysisResult, JsonValue, _json_value


def _explain(nodes: list, locale: Locale) -> None:
    for node in nodes:
        # Only a single identity from the checked catalog may carry health information.
        # Recognised names (Tier 2) and spelling suggestions never do.
        node["health"] = (
            _json_value(get_health_knowledge(node["candidates"][0]["id"], locale))
            if node.get("status") == "confirmed" else None
        )
        _explain(node["children"], locale)


def analysis_payload(result: AnalysisResult, locale: Locale) -> dict[str, JsonValue]:
    payload = result.to_dict()
    text = result.original_text
    if not text or not text.strip():
        return payload
    ingredients = payload["ingredients"]["data"]
    # Without a catalog the engine returns a plain parse that has no identities.
    if "catalog_version" in ingredients:
        _explain(ingredients["ingredients"], locale)
    payload["allergens"]["data"]["ingredient_evidence"] = [
        _json_value(item) for item in detect_ingredient_allergens(text, recognised_tier()).ingredient_evidence
        if item.kind != "unknown"
    ]
    per_hundred = calculate_per_hundred(result.nutrition.data) if result.nutrition.data else None
    payload["nutrition"]["data"]["per_100"] = _json_value(per_hundred)
    printed = parse_label_dates(text)
    payload["nutrition"]["data"]["printed_dates"] = _json_value(printed.dates)
    payload["nutrition"]["data"]["date_warnings"] = _json_value(printed.warnings)
    return payload
