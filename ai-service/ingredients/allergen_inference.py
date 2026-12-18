"""Report curated ingredient evidence separately from printed allergen statements."""

import re
from dataclasses import dataclass
from typing import Literal

from .allergens import AllergenStatement, parse_allergen_declarations
from .catalog import _normalize_name
from .enrichment import _name_query
from .parser import Ingredient, ParseWarning, Span, parse_ingredients


@dataclass(frozen=True)
class AllergenReference:
    authority: str
    url: str
    jurisdiction: str
    scope: str


_FSSAI = AllergenReference(
    "FSSAI", "https://fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf#page=19",
    "India", "Version IX, regulation 5(14), lists named foods and product groups. "
    "Ingredient evidence does not establish an exemption or declaration requirement.",
)
_FDA = AllergenReference(
    "FDA", "https://www.fda.gov/consumers/consumer-updates/have-food-allergies-read-label",
    "United States", "Identifies casein, sodium caseinate and whey as milk proteins and illustrates "
    "source-qualified ingredients. U.S. declaration rules do not determine Indian requirements.",
)

# The multilingual names are FoodWise aliases. References support the food-source
# relationship without verifying the composition, concentration or safety of a product.
_RULES: dict[str, tuple[str, AllergenReference]] = {}
for _allergen, _reference, _names in (
    ("milk", _FSSAI, ("milk", "పాలు", "दूध")),
    ("egg", _FSSAI, ("egg", "eggs", "గుడ్డు", "గుడ్లు", "अंडा", "अंडे")),
    ("peanut", _FSSAI, ("peanut", "peanuts", "groundnut", "groundnuts", "వేరుశెనగ", "వేరుశెనగలు", "मूंगफली", "मूँगफली")),
    ("tree_nuts", _FSSAI, ("tree nuts", "చెట్టు కాయలు", "पेड़ के मेवे")),
    ("wheat", _FSSAI, ("wheat", "గోధుమ", "గోధుమలు", "गेहूं", "गेहूँ")),
    ("rye", _FSSAI, ("rye",)),
    ("barley", _FSSAI, ("barley", "బార్లీ", "जौ")),
    ("oats", _FSSAI, ("oats", "ఓట్స్", "ओट्स")),
    ("spelt", _FSSAI, ("spelt",)),
    ("soy", _FSSAI, ("soy", "soya", "soybean", "soybeans", "సోయా", "सोया", "सोयाबीन")),
    ("fish", _FSSAI, ("fish", "చేప", "చేపలు", "मछली")),
    ("crustacean", _FSSAI, ("crustacean", "crustaceans")),
    ("crustacean", _FDA, ("shrimp", "crab")),
    ("almond", _FSSAI, ("almond", "almonds", "బాదం", "बादाम")),
    ("cashew", _FSSAI, ("cashew", "cashews", "జీడిపప్పు", "काजू")),
    ("sesame", _FDA, ("sesame", "sesame seeds", "నువ్వులు", "तिल")),
    ("milk", _FDA, ("casein", "sodium caseinate", "whey", "whey powder", "whey protein",
                    "కేసిన్", "వే ప్రోటీన్", "केसीन", "व्हे प्रोटीन")),
    ("wheat", _FDA, ("wheat flour", "గోధుమ పిండి", "गेहूं का आटा", "गेहूँ का आटा")),
    ("wheat", _FSSAI, ("refined wheat flour", "whole wheat flour", "maida", "మైదా", "मैदा")),
    ("soy", _FDA, ("soy lecithin", "soya lecithin", "సోయా లెసిథిన్", "सोया लेसिथिन")),
    ("milk", _FSSAI, ("milk powder", "పాల పొడి", "दूध पाउडर")),
    ("egg", _FSSAI, ("egg white", "గుడ్డు తెల్లసొన", "अंडे की सफेदी")),
):
    _RULES.update((_normalize_name(name), (_allergen, _reference)) for name in _names)

_ALTERNATIVES = re.compile(r"\s+(?:or|and/or|లేదా|या)\s+|\s*/\s*")
_CONJUNCTIONS = re.compile(r"\s+(?:and|మరియు|और)\s+|\s*&\s*")
_NEGATED_CONTEXT = re.compile(
    r"(?:^|[\s-])(?:no|not|without|free|లేదు|లేని|नहीं|बिना|रहित)(?=$|[\s-])"
)
_NUTS = {"almond", "cashew", "tree_nuts"}
_SOURCE_QUALIFIERS = {"lecithin": "soy", "flour": "wheat", "whey": "milk"}


@dataclass(frozen=True)
class AllergenCandidate:
    allergen: str
    matched_name: str
    reference: AllergenReference


@dataclass(frozen=True)
class IngredientAllergenEvidence:
    kind: Literal["ingredient_derived", "ambiguous", "unknown"]
    original_text: str
    span: Span
    candidates: tuple[AllergenCandidate, ...]


@dataclass(frozen=True)
class IngredientAllergenResult:
    original_text: str | None
    declared: tuple[AllergenStatement, ...]
    precautionary: tuple[AllergenStatement, ...]
    printed_uncertainty: tuple[AllergenStatement, ...]
    ingredient_evidence: tuple[IngredientAllergenEvidence, ...]
    warnings: tuple[ParseWarning, ...]


def _overlaps(first: Span, second: Span) -> bool:
    return first[0] < second[1] and second[0] < first[1]


def _conflicts(allergen: str, claims: set[str]) -> bool:
    return allergen in claims or (
        allergen in _NUTS and ("tree_nuts" in claims or allergen == "tree_nuts" and bool(claims & _NUTS))
    )


def detect_ingredient_allergens(text: str) -> IngredientAllergenResult:
    """Analyze bounded label text. Unknown evidence never represents absence."""
    parsed = parse_ingredients(text)
    printed = parse_allergen_declarations(text)
    warnings = list(dict.fromkeys((*parsed.warnings, *printed.warnings)))
    statements = printed.statements
    absence_claims = {
        allergen for item in statements if item.kind == "absence_claim"
        for allergen in (*item.allergens, *(name for group in item.alternative_groups for name in group.allergens))
    }
    parenthetical_warnings = tuple(
        warning.span for warning in parsed.warnings if warning.code == "ambiguous_parenthetical"
    )
    evidence: list[IngredientAllergenEvidence] = []

    def visit(node: Ingredient, parent_uncertain: bool = False) -> None:
        if any(_overlaps(node.span, item.span) for item in statements):
            return
        name = _normalize_name(_name_query(node))
        options = _ALTERNATIVES.split(name)
        terms = [term for option in options for term in _CONJUNCTIONS.split(option)]
        ambiguous_context = (
            parent_uncertain or len(options) > 1 or bool(node.additive_codes)
            or bool(_NEGATED_CONTEXT.search(name))
            or (len(terms) > 1 and any(term not in _RULES for term in terms))
            or any(start < node.span[0] and node.span[1] < end for start, end in parenthetical_warnings)
        )
        candidates = tuple(
            AllergenCandidate(match[0], term, match[1]) for term in dict.fromkeys(terms)
            if (match := _RULES.get(term)) is not None
        )
        # These source qualifiers are specifically illustrated by the FDA.
        qualified = False
        if not ambiguous_context and len(terms) == 1 and len(node.children) == 1:
            child = node.children[0]
            source = _normalize_name(child.name)
            expected = _SOURCE_QUALIFIERS.get(terms[0])
            source_rule = _RULES.get(source)
            if (expected is not None and not child.children and not child.additive_codes
                    and source_rule is not None and source_rule[0] == expected):
                candidates = (AllergenCandidate(expected, f"{terms[0]} ({source})", _FDA),)
                qualified = True
            elif expected is not None and source_rule is not None and source_rule[0] != expected:
                ambiguous_context = True
                warnings.append(ParseWarning("conflicting_ingredient_source_qualifier", node.span))
        conflict = any(_conflicts(candidate.allergen, absence_claims) for candidate in candidates)
        if conflict:
            warnings.append(ParseWarning("ingredient_allergen_conflicts_with_absence_claim", node.span))
        if not candidates:
            kind = "unknown"
        elif ambiguous_context or conflict:
            kind = "ambiguous"
            warnings.append(ParseWarning("ambiguous_ingredient_allergen", node.span))
        else:
            kind = "ingredient_derived"
        evidence.append(IngredientAllergenEvidence(kind, node.original_text, node.span, candidates))
        if not qualified:
            for child in node.children:
                visit(child, ambiguous_context or conflict)

    unheaded = any(warning.code == "missing_ingredient_heading" for warning in parsed.warnings)
    for ingredient in parsed.ingredients:
        visit(ingredient, unheaded)
    return IngredientAllergenResult(
        parsed.original_text,
        tuple(item for item in statements if item.kind == "explicit"),
        tuple(item for item in statements if item.kind in {"precautionary", "shared_facility"}),
        tuple(item for item in statements if item.kind in {"absence_claim", "unknown"} or
              item.alternative_groups or item.unresolved_terms),
        tuple(evidence),
        tuple(warnings),
    )
