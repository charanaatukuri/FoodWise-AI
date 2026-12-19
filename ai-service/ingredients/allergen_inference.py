"""Report curated ingredient evidence separately from printed allergen statements."""

import re
from dataclasses import dataclass
from typing import Literal

from .allergens import AllergenStatement, parse_allergen_declarations
from .catalog import _normalize_name
from .enrichment import _name_query
from .parser import Ingredient, ParseWarning, Span, parse_ingredients
from .recognised import RecognisedTier, strip_descriptors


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

_FDA_MALT = AllergenReference(
    "FDA", "https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/"
    "questions-and-answers-gluten-free-food-labeling-final-rule", "United States",
    "States that malt extract and malt syrup are made from barley, a gluten-containing grain. "
    "U.S. labelling rules do not determine Indian requirements.",
)
_FSSAI_HING = AllergenReference(
    "FSSAI", "https://fssai.gov.in/faqs/?p=1751", "India",
    "Compounded asafoetida is blended with gum arabic, edible starches or edible cereal flour. "
    "The cereal is not named, so wheat is possible and not confirmed.",
)
_OFF = AllergenReference(
    "Open Food Facts", "https://world.openfoodfacts.org/data", "International",
    "Community allergen tag for this ingredient name, licensed under ODbL. FoodWise has not checked it.",
)

# The multilingual names are FoodWise aliases. References support the food-source
# relationship without verifying the composition, concentration or safety of a product.
_RULES: dict[str, tuple[str, AllergenReference]] = {}
for _allergen, _reference, _names in (
    ("milk", _FSSAI, ("milk", "పాలు", "दूध")),
    ("egg", _FSSAI, ("egg", "eggs", "గుడ్డు", "గుడ్లు", "अंडा", "अंडे")),
    ("peanut", _FSSAI, ("peanut", "peanuts", "groundnut", "groundnuts", "mungphali", "వేరుశెనగ", "వేరుశెనగలు", "मूंगफली", "मूँगफली")),
    ("tree_nuts", _FSSAI, ("tree nuts", "చెట్టు కాయలు", "पेड़ के मेवे")),
    ("wheat", _FSSAI, ("wheat", "గోధుమ", "గోధుమలు", "गेहूं", "गेहूँ")),
    ("rye", _FSSAI, ("rye",)),
    ("barley", _FSSAI, ("barley", "బార్లీ", "जौ")),
    ("oats", _FSSAI, ("oats", "oat", "oat flour", "oat fibre", "oat fiber", "oat bran", "oat flakes", "rolled oats",
                     "oatmeal", "ఓట్స్", "ఓట్స్ పిండి", "ओट्स", "जई", "ओट्स का आटा", "जई का आटा")),
    ("barley", _FDA_MALT, ("barley malt", "malted barley", "barley malt extract", "barley malt flour")),
    ("gluten", _FDA_MALT, ("malt", "malt extract", "malt syrup", "malt flour", "మాల్ట్", "माल्ट")),
    ("wheat", _FSSAI_HING, ("hing", "asafoetida", "asafetida", "compounded asafoetida", "compounded hing",
                            "hing powder", "asafoetida powder", "ఇంగువ", "हींग")),
    ("spelt", _FSSAI, ("spelt",)),
    ("soy", _FSSAI, ("soy", "soya", "soybean", "soybeans", "సోయా", "सोया", "सोयाबीन")),
    ("fish", _FSSAI, ("fish", "చేప", "చేపలు", "मछली")),
    ("crustacean", _FSSAI, ("crustacean", "crustaceans")),
    ("crustacean", _FDA, ("shrimp", "crab")),
    ("almond", _FSSAI, ("almond", "almonds", "badam", "బాదం", "बादाम")),
    ("cashew", _FSSAI, ("cashew", "cashews", "kaju", "జీడిపప్పు", "काजू")),
    ("sesame", _FDA, ("sesame", "sesame seeds", "til", "నువ్వులు", "तिल")),
    ("milk", _FDA, ("casein", "sodium caseinate", "whey", "whey powder", "whey protein",
                    "కేసిన్", "వే ప్రోటీన్", "केसीन", "व्हे प्रोटीन")),
    ("wheat", _FDA, ("wheat flour", "గోధుమ పిండి", "गेहूं का आटा", "गेहूँ का आटा")),
    ("wheat", _FSSAI, ("refined wheat flour", "whole wheat flour", "maida", "మైదా", "मैदा")),
    ("soy", _FDA, ("soy lecithin", "soya lecithin", "సోయా లెసిథిన్", "सोया लेसिथिन")),
    ("milk", _FSSAI, ("milk powder", "పాల పొడి", "दूध पाउडर")),
    ("milk", _FSSAI, (
        "milk solid", "milk solids", "పాల ఘనపదార్థాలు", "పాల ఘనాలు", "दुग्ध ठोस", "दूध के ठोस पदार्थ",
        "whole milk powder", "skimmed milk powder", "skim milk powder", "partly skimmed milk powder", "dried milk",
        "दुग्ध चूर्ण", "dried whey", "వే పొడి", "వే పౌడర్", "व्हे पाउडर", "मट्ठा पाउडर",
        "butter", "table butter", "white butter", "వెన్న", "मक्खन",
        "ghee", "cow ghee", "desi ghee", "నెయ్యి", "घी", "देसी घी",
        "cheese powder", "dried cheese powder", "చీజ్ పొడి", "చీజ్ పౌడర్", "चीज़ पाउडर",
    )),
    # FSSAI does not require the declaration for oils. The peanut source is still reported.
    ("peanut", _FSSAI, (
        "roasted peanuts", "groundnut oil", "peanut oil", "refined groundnut oil", "refined peanut oil",
        "వేరుశెనగ నూనె", "मूंगफली का तेल", "मूँगफली का तेल", "मूंगफली तेल",
    )),
    ("cashew", _FSSAI, ("cashew nut", "cashew nuts")),
    ("almond", _FSSAI, ("బాదం పప్పు",)),
    ("wheat", _FSSAI, (
        "atta", "wheat flour (atta)", "wheat atta", "whole wheat atta", "refined flour (maida)", "ఆటా", "आटा",
        "suji", "sooji", "rawa", "rava", "semolina", "wheat rava", "wheat rawa", "wheat suji", "wheat semolina",
        "durum wheat semolina", "గోధుమ రవ్వ", "రవ్వ", "సూజీ", "सूजी", "रवा", "गेहूँ की सूजी", "गेहूं की सूजी",
    )),
    ("sulphite", _FSSAI, (
        "sulphite", "sulphites", "sulfite", "sulfites", "సల్ఫైట్", "సల్ఫైట్లు", "सल्फाइट",
        "sulphur dioxide", "sulfur dioxide", "సల్ఫర్ డయాక్సైడ్", "सल्फर डाइऑक्साइड",
        *(f"{base} {form}" for base in ("sodium", "potassium", "calcium") for form in (
            "sulphite", "sulfite", "hydrogen sulphite", "hydrogen sulfite", "bisulphite", "bisulfite",
            "metabisulphite", "metabisulfite", "disulphite", "disulfite")),
        *(f"{base} {form}" for base in ("సోడియం", "పొటాషియం", "కాల్షియం")
          for form in ("సల్ఫైట్", "బైసల్ఫైట్", "మెటాబైసల్ఫైట్")),
        *(f"{base} {form}" for base in ("सोडियम", "पोटैशियम", "कैल्शियम")
          for form in ("सल्फाइट", "बाइसल्फाइट", "मेटाबाइसल्फाइट")),
    )),
    ("egg", _FSSAI, ("egg white", "గుడ్డు తెల్లసొన", "अंडे की सफेदी")),
):
    _RULES.update((_normalize_name(name), (_allergen, _reference)) for name in _names)

_ALTERNATIVES = re.compile(r"\s+(?:or|and/or|లేదా|या)\s+|\s*/\s*")
_CONJUNCTIONS = re.compile(r"\s+(?:and|మరియు|और)\s+|\s*&\s*")
_NEGATED_CONTEXT = re.compile(
    r"(?:^|[\s-])(?:no|not|without|free|లేదు|లేని|नहीं|बिना|रहित)(?=$|[\s-])"
)
# Printed codes identify only sulphites. INS 322 never identifies a lecithin source.
_SULPHITE_CODES = {str(number) for number in range(220, 229)}
_LECITHIN_CODES = {"322"}
# These names mean wheat unless the label names another grain, as in "suji (rice)".
_GRAIN_NEUTRAL_WHEAT = {_normalize_name(name) for name in (
    "atta", "suji", "sooji", "rawa", "rava", "semolina", "ఆటా", "రవ్వ", "సూజీ", "आटा", "सूजी", "रवा",
)}
_WHEAT_WORDS = {"wheat", "గోధుమ", "గోధుమలు", "गेहूं", "गेहूँ"}
_OTHER_GRAIN_WORDS = {_normalize_name(name) for name in (
    "rice", "corn", "maize", "bajra", "jowar", "ragi", "millet", "millets", "barley", "oat", "oats", "rye",
    "sorghum", "besan", "gram", "quinoa", "amaranth", "singhara", "kuttu", "buckwheat",
    "బియ్యం", "వరి", "మొక్కజొన్న", "సజ్జ", "సజ్జలు", "జొన్న", "జొన్నలు", "రాగి", "రాగులు", "శనగ",
    "चावल", "मक्का", "मक्के", "बाजरा", "बाजरे", "ज्वार", "रागी", "बेसन", "जौ", "कुट्टू", "सिंघाड़ा",
)}
# Malt usually means barley malt, unless the label names a grain without gluten, as in "malt (ragi)".
_MALT = {_normalize_name(name) for name in ("malt", "malt extract", "malt syrup", "malt flour", "మాల్ట్", "माल्ट")}
_GLUTEN_GRAIN_WORDS = _WHEAT_WORDS | {"barley", "rye", "oat", "oats", "spelt", "బార్లీ", "जौ"}
# Often mixed with wheat flour, so the evidence always asks for a check.
_POSSIBLE_ONLY = {_normalize_name(name) for name in (
    "hing", "asafoetida", "asafetida", "compounded asafoetida", "compounded hing",
    "hing powder", "asafoetida powder", "ఇంగువ", "हींग",
)}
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


def _names_only_another_grain(children: tuple[Ingredient, ...], expected: set[str]) -> bool:
    words = {word for child in children for word in re.split(r"[\s\-]+", _normalize_name(child.name))}
    return bool(words & _OTHER_GRAIN_WORDS) and not words & expected


def _conflicts(allergen: str, claims: set[str]) -> bool:
    return allergen in claims or (
        allergen in _NUTS and ("tree_nuts" in claims or allergen == "tree_nuts" and bool(claims & _NUTS))
    )


def _sources(term: str, tier: RecognisedTier | None) -> tuple[tuple[str, AllergenReference], ...]:
    """Reviewed rules first, then Open Food Facts tags. Close spellings are never used here."""
    if rule := _RULES.get(term) or _RULES.get(strip_descriptors(term)):
        return (rule,)
    entry = tier.lookup_name(term) if tier and term else None
    return tuple((allergen, _OFF) for allergen in entry.allergens) if entry else ()


def detect_ingredient_allergens(text: str, tier: RecognisedTier | None = None) -> IngredientAllergenResult:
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
        sulphite_codes = [code for code in node.additive_codes if code.number in _SULPHITE_CODES]
        found = {term: _sources(term, tier) for term in terms}
        matched = {allergen for sources in found.values() for allergen, _ in sources}
        # A code that agrees with the printed name, such as "soya lecithin (INS 322)", adds no doubt.
        unexplained_code = any(
            not (code.number in _SULPHITE_CODES and matched <= {"sulphite"})
            and not (code.number in _LECITHIN_CODES and matched == {"soy"})
            for code in node.additive_codes
        )
        ambiguous_context = (
            parent_uncertain or len(options) > 1 or unexplained_code
            or bool(_NEGATED_CONTEXT.search(name))
            or (len(terms) > 1 and any(not found[term] for term in terms))
            or any(start < node.span[0] and node.span[1] < end for start, end in parenthetical_warnings)
        )
        candidates = tuple(
            AllergenCandidate(allergen, term, reference) for term, sources in found.items()
            for allergen, reference in sources
            if not (term in _GRAIN_NEUTRAL_WHEAT and _names_only_another_grain(node.children, _WHEAT_WORDS))
            and not (term in _MALT and _names_only_another_grain(node.children, _GLUTEN_GRAIN_WORDS))
        )
        if sulphite_codes and "sulphite" not in matched:
            candidates += (AllergenCandidate("sulphite", sulphite_codes[0].original_text, _FSSAI),)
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
        elif ambiguous_context or conflict or any(strip_descriptors(term) in _POSSIBLE_ONLY for term in terms):
            kind = "ambiguous"
            warnings.append(ParseWarning("ambiguous_ingredient_allergen", node.span))
        else:
            kind = "ingredient_derived"
        evidence.append(IngredientAllergenEvidence(kind, node.original_text, node.span, candidates))
        if not qualified:
            for child in node.children:
                visit(child, ambiguous_context or conflict)

    # Without a heading, or with a bracket that has no partner, the list is not certain enough for a definite claim.
    uncertain = any(warning.code in {"missing_ingredient_heading", "unclosed_parenthesis", "unmatched_closing_parenthesis"}
                    for warning in parsed.warnings)
    for ingredient in parsed.ingredients:
        visit(ingredient, uncertain)
    return IngredientAllergenResult(
        parsed.original_text,
        tuple(item for item in statements if item.kind == "explicit"),
        tuple(item for item in statements if item.kind in {"precautionary", "shared_facility"}),
        tuple(item for item in statements if item.kind in {"absence_claim", "unknown"} or
              item.alternative_groups or item.unresolved_terms),
        tuple(evidence),
        tuple(warnings),
    )
