"""Extract printed allergen statements from bounded label text."""

import re
from dataclasses import dataclass
from typing import Literal

from .parser import MAX_TEXT_LENGTH, ParseWarning, Span, _normalize, _trim

StatementKind = Literal["explicit", "precautionary", "shared_facility", "absence_claim", "unknown"]
_HEADING = re.compile(
    r"^(?:allergens?|allergen (?:advice|information|declaration)|అలెర్జీ (?:సమాచారం|హెచ్చరిక)"
    r"|एलर्जी (?:की जानकारी|सूचना|चेतावनी))\s*:\s*"
)
_CLAUSES = re.compile(r"[^\r\n.;।!?！？；]+")
_CONJUNCTION = re.compile(r"\s*&\s*|\s+(?:and|మరియు|और)\s+")
_ALTERNATIVE = re.compile(r"\s+(?:or|లేదా|या)\s+")
_ITEM_BREAK = re.compile(r"\s*[,/]\s*")
_RULES: tuple[tuple[StatementKind, re.Pattern[str]], ...] = (
    ("shared_facility", re.compile(
        r"(?:manufactured|processed|made|packed) (?:in|on) (?:a |the )?"
        r"(?:(?:shared|same) )?(?:facility|equipment|plant) (?:that (?:also )?(?:processes|handles|uses)|with)"
        r"\s*:?[ ]*(?P<items>.+)"
        r"|(?P<local>.+?)\s+(?:ప్రాసెస్ చేసే సదుపాయంలో తయారు చేయబడింది"
        r"|संसाधित करने वाली सुविधा में निर्मित)"
    )),
    ("absence_claim", re.compile(
        r"(?:does not contain|doesn't contain|free from|free of|no)\s*:?[ ]+(?P<items>.+)"
        r"|(?P<local>.+?)(?:[- ]free|\s+(?:లేదు|నుండి విముక్తం|नहीं है|से मुक्त))"
    )),
    ("precautionary", re.compile(
        r"(?:may contain(?: traces of)?|may be present)\s*:?\s+(?P<items>.+)"
        r"|(?P<local>.+?)\s+(?:ఉండవచ్చు|కలిగి ఉండవచ్చు|हो सकता है|हो सकती है|हो सकते हैं|हो सकती हैं)"
    )),
    ("explicit", re.compile(
        r"contains?\s*:\s*(?P<colon>.+)|contains\s+(?P<items>.+)"
        r"|(?P<local>.+?)\s+(?:కలిగి ఉంది|ఉంది|शामिल हैं|मौजूद है|मौजूद हैं|है|हैं)"
    )),
)
_CUE = re.compile(
    r"^(?:contains?\b|may\b|free\b|no\b|does\b|cannot guarantee\b"
    r"|manufactured\b|processed\b|made\b|packed\b)"
    r"|(?:ఉండవచ్చు|కలిగి ఉంది|లేదు|हो सकता है|हो सकती है|हो सकते हैं|हो सकती हैं|शामिल हैं|नहीं है|से मुक्त)$"
)
_NEGATION = re.compile(r"(?:^|\s)(?:no|not|without|except|లేదు|కాదు|नहीं|बिना)(?=\s|$|[,/])")
_OTHER_SECTION = re.compile(
    r"^(?:ingredients?|ingredient list|nutrition(?:al)?(?: facts| information| values)?"
    r"|పదార్థాలు|కావలసిన పదార్థాలు|పోషక విలువలు|सामग्री|सामग्रियाँ|घटक|पोषण जानकारी)\s*:"
)
_HEADING_ONLY = re.compile(
    r"^(?:allergens?|allergen (?:advice|information|declaration)|అలెర్జీ (?:సమాచారం|హెచ్చరిక)"
    r"|एलर्जी (?:की जानकारी|सूचना|चेतावनी))$"
)

# Canonical IDs group only declared aliases. There is no ingredient-to-allergen mapping.
_ALIASES = {
    alias: allergen
    for allergen, variants in {
        "milk": ("milk", "పాలు", "పాలను", "दूध"),
        "egg": ("egg", "eggs", "గుడ్డు", "గుడ్లు", "अंडा", "अंडे"),
        "peanut": ("peanut", "peanuts", "groundnut", "groundnuts", "వేరుశెనగ", "వేరుశెనగలు", "मूंगफली", "मूँगफली"),
        "tree_nuts": ("tree nuts", "చెట్టు కాయలు", "पेड़ के मेवे"),
        "wheat": ("wheat", "గోధుమ", "గోధుమలు", "गेहूं", "गेहूँ"),
        "gluten": ("gluten", "గ్లూటెన్", "ग्लूटेन"),
        "soy": ("soy", "soya", "soybean", "soybeans", "సోయా", "सोया", "सोयाबीन"),
        "fish": ("fish", "చేప", "చేపలు", "मछली"),
        "sesame": ("sesame", "sesame seeds", "నువ్వులు", "तिल"),
        "mustard": ("mustard", "ఆవాలు", "सरसों"),
        "almond": ("almond", "almonds", "బాదం", "बादाम"),
        "sulphite": ("sulphite", "sulphites", "sulfite", "sulfites", "sulphur dioxide", "sulfur dioxide",
                     "సల్ఫైట్", "సల్ఫైట్లు", "సల్ఫైట్‌లు", "सल्फाइट", "सल्फाइट्स"),
        "cashew": ("cashew", "cashews", "జీడిపప్పు", "काजू"),
        "crustacean": ("crustacean", "crustaceans", "shrimp", "shrimps", "prawn", "prawns", "crab", "lobster",
                       "రొయ్యలు", "పీతలు", "పీత", "झींगा", "केकड़ा"),
        "mollusc": ("mollusc", "molluscs", "mollusk", "mollusks", "squid", "mussel", "mussels", "oyster", "oysters",
                    "clam", "clams", "ఆల్చిప్పలు", "స్క్విడ్", "सीप", "स्क्विड"),
        # This word covers both groups, so it is reported for either choice.
        "shellfish": ("shellfish", "shell fish", "షెల్‌ఫిష్", "शेलफ़िश", "शेलफिश"),
        "celery": ("celery", "సెలెరీ", "अजमोद", "सेलरी"),
        "lupin": ("lupin", "lupine", "లూపిన్", "ल्यूपिन"),
    }.items()
    for alias in variants
}


@dataclass(frozen=True)
class AllergenAlternative:
    allergens: tuple[str, ...]
    unresolved_terms: tuple[str, ...]


@dataclass(frozen=True)
class AllergenStatement:
    kind: StatementKind
    allergens: tuple[str, ...]
    unresolved_terms: tuple[str, ...]
    original_text: str
    span: Span
    alternative_groups: tuple[AllergenAlternative, ...] = ()


@dataclass(frozen=True)
class AllergenResult:
    original_text: str | None
    normalized_text: str | None
    status: Literal["statements_found", "unknown"]
    statements: tuple[AllergenStatement, ...]
    warnings: tuple[ParseWarning, ...]


def _classify(text: str, headed: bool) -> tuple[StatementKind, str] | None:
    for kind, pattern in _RULES:
        if match := pattern.fullmatch(text):
            subjects = next(value for value in match.groupdict().values() if value is not None)
            if _NEGATION.search(subjects) or not _balanced_parentheses(subjects):
                return "unknown", text
            return kind, subjects
    if headed:
        return ("unknown" if _CUE.search(text) or _NEGATION.search(text) else "explicit"), text
    if _CUE.search(text):
        return "unknown", text
    return None


def _balanced_parentheses(text: str) -> bool:
    depth = 0
    for character in text:
        if character == "(":
            depth += 1
        elif character == ")":
            depth -= 1
            if depth < 0:
                return False
    return depth == 0


def _record_statement(
    kind: StatementKind, subjects: str, original: str, span: Span,
    observed: dict[str, set[StatementKind]], warnings: list[ParseWarning],
) -> AllergenStatement:
    allergens: list[str] = []
    unresolved: list[str] = []
    alternatives: list[AllergenAlternative] = []
    terms: list[str] = []
    if kind != "unknown":
        options = _ALTERNATIVE.split(subjects)
        # Mixed conjunctions have no reliable grouping without explicit label syntax.
        group_terms = [
            term for option in options for item in _CONJUNCTION.split(option)
            for term in _ITEM_BREAK.split(item)
        ]
        if len(options) > 1:
            alternatives.append(AllergenAlternative(
                tuple(dict.fromkeys(_ALIASES[term] for term in group_terms if term in _ALIASES)),
                tuple(term for term in group_terms if term not in _ALIASES),
            ))
            warnings.append(ParseWarning("ambiguous_allergen_alternatives", span))
        else:
            terms = group_terms
        for term in terms:
            if allergen := _ALIASES.get(term):
                previous = observed.setdefault(allergen, set())
                if kind in previous:
                    warnings.append(ParseWarning("duplicate_declaration", span))
                if (kind == "absence_claim" and previous - {"absence_claim"}) or (
                    kind != "absence_claim" and "absence_claim" in previous
                ):
                    warnings.append(ParseWarning("conflicting_declarations", span))
                previous.add(kind)
                if allergen not in allergens:
                    allergens.append(allergen)
            else:
                unresolved.append(term)
    else:
        unresolved.append(subjects)
    if unresolved or not (allergens or alternatives):
        warnings.append(ParseWarning("ambiguous_allergen_statement", span))
    return AllergenStatement(
        kind if allergens or alternatives else "unknown", tuple(allergens), tuple(unresolved),
        original[slice(*span)], span, tuple(alternatives),
    )


def parse_allergen_declarations(text: str) -> AllergenResult:
    """Return label evidence. Status describes parsing, never product safety."""
    if len(text) > MAX_TEXT_LENGTH:
        return AllergenResult(None, None, "unknown", (), (ParseWarning("input_too_long", (0, len(text))),))
    normalized = _normalize(text)
    if not normalized:
        return AllergenResult(text, normalized, "unknown", (), (ParseWarning("empty_input", (0, len(text))),))

    statements: list[AllergenStatement] = []
    warnings: list[ParseWarning] = []
    observed: dict[str, set[StatementKind]] = {}
    pending_heading: Span | None = None
    for clause in _CLAUSES.finditer(text):
        span = _trim(text, *clause.span())
        candidate = _normalize(text[slice(*span)]).casefold()
        if not candidate:
            continue
        heading = _HEADING.match(candidate)
        if heading or _HEADING_ONLY.fullmatch(candidate) or _OTHER_SECTION.match(candidate):
            if pending_heading is not None:
                warnings.append(ParseWarning("empty_allergen_heading", pending_heading))
                pending_heading = None
        if _OTHER_SECTION.match(candidate):
            continue
        if heading or _HEADING_ONLY.fullmatch(candidate):
            candidate = candidate[heading.end():] if heading else ""
            if not candidate:
                pending_heading = span
                continue
        headed = heading is not None or pending_heading is not None
        if pending_heading is not None:
            span = (pending_heading[0], span[1])
            pending_heading = None
        classification = _classify(candidate, headed)
        if classification is not None:
            statements.append(_record_statement(*classification, text, span, observed, warnings))
    if pending_heading is not None:
        warnings.append(ParseWarning("empty_allergen_heading", pending_heading))
    if not statements:
        warnings.append(ParseWarning("no_allergen_statements", (0, len(text))))
    status = "statements_found" if observed else "unknown"
    return AllergenResult(text, normalized, status, tuple(statements), tuple(warnings))
