"""Parse printed nutrition values without deriving consumption amounts."""

import re
from dataclasses import dataclass
from decimal import Decimal, localcontext
from typing import Literal

from ingredients.parser import MAX_TEXT_LENGTH, ParseWarning, Span, _normalize, _trim

Basis = Literal["per_100_g", "per_100_ml", "per_serving", "per_packet", "unknown"]
Dimension = Literal["mass", "volume", "energy", "count", "percent"]
AmountStatus = Literal["number", "trace", "missing", "invalid"]
QuantityKind = Literal["nutrient", "daily_value"]


@dataclass(frozen=True)
class Amount:
    original_text: str
    span: Span
    status: AmountStatus
    original_value: str | None = None
    original_unit: str | None = None
    qualifier: str | None = None
    value: Decimal | None = None
    normalized_value: Decimal | None = None
    normalized_unit: str | None = None
    dimension: Dimension | None = None
    # The printed text was corrected, so a person should compare it with the pack.
    needs_check: bool = False


@dataclass(frozen=True)
class NutritionValue:
    nutrient: str
    original_name: str
    name_span: Span
    basis: Basis
    kind: QuantityKind
    column: int
    basis_span: Span | None
    amount: Amount


@dataclass(frozen=True)
class PackageMeasure:
    name: str
    original_name: str
    name_span: Span
    amount: Amount
    expected_dimension: Dimension | None = None

    @property
    def has_unit_conflict(self) -> bool:
        return (
            self.expected_dimension is not None and self.amount.dimension is not None
            and self.expected_dimension != self.amount.dimension
        )


@dataclass(frozen=True)
class NutritionResult:
    original_text: str | None
    normalized_text: str | None
    values: tuple[NutritionValue, ...]
    package_measures: tuple[PackageMeasure, ...]
    warnings: tuple[ParseWarning, ...]


@dataclass(frozen=True)
class _Column:
    basis: Basis
    kind: QuantityKind
    span: Span | None = None


_NUTRIENTS = {
    "energy": ("energy", "calories", "శక్తి", "కేలరీలు", "ऊर्जा", "कैलोरी"),
    "protein": ("protein", "proteins", "ప్రోటీన్", "మాంసకృత్తులు", "प्रोटीन"),
    "carbohydrates": ("carbohydrate", "carbohydrates", "total carbohydrate", "total carbohydrates",
                      "కార్బోహైడ్రేట్లు", "कार्बोहाइड्रेट", "कुल कार्बोहाइड्रेट"),
    "sugars": ("sugar", "sugars", "total sugar", "total sugars", "చక్కెరలు", "మొత్తం చక్కెరలు",
               "शर्करा", "चीनी", "कुल शर्करा"),
    "added_sugars": ("added sugar", "added sugars", "includes added sugar", "includes added sugars",
                     "జోడించిన చక్కెరలు", "కలిపిన చక్కెర", "अतिरिक्त शर्करा", "मिलाई गई चीनी"),
    "fat": ("fat", "fats", "total fat", "కొవ్వు", "మొత్తం కొవ్వు", "वसा", "कुल वसा"),
    "saturated_fat": ("saturated fat", "సంతృప్త కొవ్వు", "संतृप्त वसा"),
    "trans_fat": ("trans fat", "ట్రాన్స్ కొవ్వు", "ट्रांस वसा"),
    "fibre": ("fiber", "fibre", "dietary fiber", "dietary fibre", "పీచు", "ఆహార పీచు",
              "फाइबर", "आहार रेशा"),
    "sodium": ("sodium", "సోడియం", "सोडियम"),
    "salt": ("salt", "ఉప్పు", "नमक"),
    "cholesterol": ("cholesterol", "కొలెస్ట్రాల్", "कोलेस्ट्रॉल"),
}
# "Calories" on a food label always means kilocalories, and the unit is often left out.
_CALORIES = {"calories", "కేలరీలు", "कैलोरी"}
_NET_DIMENSIONS: dict[str, Dimension] = {
    "net weight": "mass", "నికర బరువు": "mass", "शुद्ध वजन": "mass", "शुद्ध वज़न": "mass",
    "net volume": "volume", "నికర ఘనపరిమాణం": "volume", "నికర ఘన పరిమాణం": "volume",
    "शुद्ध आयतन": "volume",
}
_PACKAGE = {
    "serving_size": ("serving size", "పరిమాణం ప్రతి సర్వింగ్", "సర్వింగ్ పరిమాణం", "परोसने का आकार",
                     "सर्विंग का आकार"),
    "net_quantity": ("net quantity", "నికర పరిమాణం", "शुद्ध मात्रा", *_NET_DIMENSIONS),
    "servings_per_packet": ("servings per packet", "servings per pack", "servings per package",
                            "servings per container", "number of servings per pack", "no. of servings per pack", "ప్యాకెట్‌కు సర్వింగ్‌లు", "ప్యాకెట్‌కు సర్వింగులు",
                            "प्रति पैकेट सर्विंग", "प्रति पैकेट सर्विंग्स"),
}
_LABELS = {alias: name for group in (_NUTRIENTS, _PACKAGE) for name, aliases in group.items() for alias in aliases}
_LABEL_PATTERN = "|".join(re.escape(label) for label in sorted(_LABELS, key=len, reverse=True))
_LABEL = re.compile(rf"^(?P<name>{_LABEL_PATTERN})(?=$|[ ():：])", re.IGNORECASE)
# Photo text often loses spaces or misreads a letter, as in "TOTALSUGARS" or "TOTALEAT". Latin nutrient names only.
_COMPACT_NAMES = {
    alias.replace(" ", ""): name for name, aliases in _NUTRIENTS.items() for alias in aliases if alias.isascii()
}
_ROW_PREFIX = re.compile(r"[\s|\-‐‑–—•*]+")
_AMOUNT_NEXT = re.compile(r"\s*(?:$|[|:：(]|(?:<=|>=|[<>≤≥~≈])?\s*\+?\d)")
# A lone letter after the value is a smudge or table line. "g" is left alone because it may be the unit.
_STRAY_LETTER = re.compile(r"(?<=[\w%])\s+[a-fh-z]\s*$", re.I)
# "14.8g" is often read as "14.89".
_G_READ_AS_9 = re.compile(r"\d+[.,]\d+9")
# Above this, sodium in a drink is more likely a lost decimal point than a real value.
_HIGH_DRINK_SODIUM = Decimal("0.2")
_HEADING = re.compile(
    r"^(?:nutrition(?:al)?(?: facts| information| values)?|పోషక(?:ాహార)? (?:సమాచారం|విలువలు)"
    r"|पोषण(?: संबंधी)? (?:जानकारी|तथ्य|मूल्य))(?=$|[ (:：])", re.IGNORECASE,
)
_TABLE_LABEL = re.compile(r"(?:nutrients?|nutrient name|పోషకం|పోషకాలు|पोषक तत्व)", re.IGNORECASE)
_OTHER_SECTION = re.compile(
    r"^(?:ingredient list|composition|పదార్థాల జాబితా|घटक सूची|सामग्री सूची|ingredients?|allergens?|allergen information|పదార్థాలు|అలెర్జీ సమాచారం|सामग्री"
    r"|एलर्जी सूचना|एलर्जी की जानकारी)\s*(?::|$)", re.IGNORECASE,
)
_PER = r"(?:per|ప్రతి|కు|प्रति)"
_MASS = r"(?:g|gm|grams?|గ్రా(?:ములు)?|ग्राम)"
_VOLUME = r"(?:ml|millilit(?:er|re)s?|మి\.?లీ\.?|మిల్లీలీటర్లు|मि\.?ली\.?|मिलीलीटर)"
_SERVING = r"(?:serving|సర్వింగ్|सर्विंग|परोस)"
_PACKET = r"(?:packet|pack|package|container|ప్యాకెట్|पैकेट)"
_BASES: tuple[tuple[Basis, str], ...] = (
    ("per_100_g", rf"{_PER}\s*100\s*{_MASS}|100\s*{_MASS}\s*(?:కు|के लिए)"),
    ("per_100_ml", rf"{_PER}\s*100\s*{_VOLUME}|100\s*{_VOLUME}\s*(?:కు|के लिए)"),
    ("per_serving", rf"{_PER}\s*{_SERVING}|{_SERVING}\s*(?:కు|के लिए)"),
    ("per_packet", rf"{_PER}\s*{_PACKET}|{_PACKET}\s*(?:కు|के लिए)"),
)
_DAILY = re.compile(r"(?:%\s*(?:dv|rda)(?:\s+per\s+serving)?|(?:dv|rda)\s*%|%\s*daily value|రోజువారీ విలువ\s*%|दैनिक मूल्य\s*%)", re.I)
_COLUMN_CUE = re.compile(
    rf"^(?:amount(?:\s|$)|per\b|ప్రతి|प्रति|%\s*(?:dv|rda|daily\b)|\d+\s*(?:{_MASS}|{_VOLUME})$)",
    re.I,
)
_SEPARATORS = re.compile(r"\||\t|;| {2,}")
_FIELD_UNIT = re.compile(r"^\s*\(\s*([^()]+?)\s*\)")
_QUANTITY = re.compile(r"(?P<qualifier><=|>=|[<>≤≥~≈])?\s*(?P<number>\+?\d+(?:[.,]\d+)?)\s*(?P<unit>[^\d\s].*?)?")
_TRACE = re.compile(r"(?P<trace>traces?|స్వల్పం|అతి స్వల్పం|अल्प मात्रा|नाममात्र)(?:\s+(?P<unit>.+))?", re.I)
_MISSING = {"", "-", "—", "–", "n/a", "na", "not declared", "లేదు", "उपलब्ध नहीं"}

_UNIT_ROWS: tuple[tuple[Dimension, str, str, tuple[str, ...]], ...] = (
    ("mass", "g", "1", ("g", "gm", "gram", "grams", "గ్రా", "గ్రాములు", "ग्राम")),
    ("mass", "g", "1000", ("kg", "kilogram", "kilograms", "కిలోగ్రాములు", "किग्रा", "किलोग्राम")),
    ("mass", "g", "0.001", ("mg", "milligram", "milligrams", "మి.గ్రా.", "మి.గ్రా", "मिलीग्राम", "मिग्रा")),
    ("mass", "g", "0.000001", ("µg", "μg", "ug", "mcg", "microgram", "micrograms", "माइक्रोग्राम")),
    ("volume", "mL", "1", ("ml", "milliliter", "milliliters", "millilitre", "millilitres",
                          "మి.లీ", "మి.లీ.", "మిల్లీలీటర్లు", "मिलीलीटर", "मि.ली", "मि.ली.")),
    ("volume", "mL", "1000", ("l", "litre", "liter", "litres", "liters", "లీటర్", "लीटर")),
    ("energy", "kJ", "1", ("kj", "kilojoule", "kilojoules", "కిలోజౌల్స్", "किलोजूल")),
    ("energy", "kJ", "4.184", ("kcal", "kilocalorie", "kilocalories", "కిలోకేలరీలు", "किलोकैलोरी")),
    ("count", "servings", "1", ("serving", "servings", "సర్వింగులు", "सर्विंग", "सर्विंग्स")),
    ("percent", "%", "1", ("%",)),
)
_UNITS = {
    alias: (dimension, target, Decimal(factor))
    for dimension, target, factor, aliases in _UNIT_ROWS
    for alias in aliases
}


_UNIT_PATTERN = "|".join(re.escape(alias) for alias in sorted(_UNITS, key=len, reverse=True))
# One printed quantity inside a row whose columns are separated only by spaces, as in "5g 6% 10g 13%".
_ROW_AMOUNT = re.compile(
    rf"(?:<=|>=|[<>≤≥~≈])?\s*\+?\d+(?:[.,]\d+)?(?:\s*(?P<unit>{_UNIT_PATTERN}))?(?=\s|$)", re.I,
)
# These nutrient names are also printed in ingredient lists, so nothing but amounts may follow them.
_ALSO_FOODS = {"sugars", "added_sugars", "salt", "fat", "fibre", "protein"}
_ROW_START = r"\s*(?:\([^()\r\n]*\))?[\s|:：.=\-–—<>≤≥~≈+]*(?=\d)"
# At least one amount is not a percentage, so "Salt 2%" in a list stays an ingredient.
_ROW_REST = re.compile(
    rf"{_ROW_START}(?=[^\r\n]*?\d(?![\d.,]|\s*%))"
    rf"(?:\d+(?:[.,]\d+)?|{_UNIT_PATTERN}|(?<![^\W\d_])[a-z](?![^\W\d_])|[\s|:/().*\-–—<>≤≥~≈+])++", re.I,
)
_LOOSE_REST = re.compile(rf"{_ROW_START}(?:(?<=\d),(?=\d)|[^,;\r\n])+")
_BARE_QUANTITY = re.compile(rf"\W*\d+(?:[.,]\d+)?\s*(?:{_MASS}|{_VOLUME}|kg|l)\W*e?\W*", re.I)
_DAILY_NOTE = re.compile(r"based\s*on\s*(?:an?\s*)?2[,.]?000", re.I)
_HEADER_PART = re.compile(
    rf"(?:amount\s+)?(?:{'|'.join(pattern for _, pattern in _BASES)})(?!\w)|(?:{_DAILY.pattern})(?!\w)\**", re.I,
)
_SERVING_WEIGHT = re.compile(
    rf"(?<![\w.,/])\d+(?:[.,]\d+)?\s*(?:{_MASS}|{_VOLUME}|కిలోగ్రాములు|kg|l)(?!\w)", re.I,
)


def _distance(left: str, right: str, limit: int) -> int:
    """Wrong, missing, extra or swapped letters, or limit + 1 when there are more."""
    if abs(len(left) - len(right)) > limit:
        return limit + 1
    before: list[int] = []
    previous = list(range(len(right) + 1))
    for row, char in enumerate(left, 1):
        current = [row]
        for column, other in enumerate(right, 1):
            current.append(min(previous[column] + 1, current[-1] + 1, previous[column - 1] + (char != other)))
            if row > 1 and column > 1 and char == right[column - 2] and left[row - 2] == other:
                current[-1] = min(current[-1], before[column - 2] + 1)
        before, previous = previous, current
    return min(previous[-1], limit + 1)


def _close_name(text: str) -> tuple[int, str] | None:
    """The end and key of a nutrient name at the start of a row, allowing lost spaces and one or two wrong letters."""
    best: tuple[int, int, str] | None = None
    tied = False
    for word in list(re.finditer(r"[^\s|:(]+", text))[:4]:
        if word[0][0].isdigit():
            break  # The value has started, as in "Includes 4g Added Sugars".
        end = word.end()
        printed = re.sub(r"\s+", "", text[:end]).casefold()
        # "Unsaturated fat" is two letters from "saturated fat" but means something else.
        if not printed.isascii() or "unsat" in printed or not _AMOUNT_NEXT.match(text, end):
            continue
        for alias, name in _COMPACT_NAMES.items():
            limit = 2 if len(alias) >= 8 else 1 if len(alias) >= 6 else 0
            distance = _distance(printed, alias, limit)
            if distance > limit:
                continue
            if best is None or distance < best[0]:
                best, tied = (distance, end, name), False
            elif distance == best[0] and name != best[2]:
                tied = True
    return None if best is None or tied else best[1:]


def _row_name(text: str, start: int, end: int) -> tuple[int, int, str] | None:
    """Where the nutrient name of a row starts and ends, and its key."""
    prefix = _ROW_PREFIX.match(text, start, end)
    start = prefix.end() if prefix else start
    exact = _LABEL.match(text[start:end])
    close = (exact.end("name"), _LABELS[exact["name"].casefold()]) if exact else _close_name(text[start:end])
    return (start, start + close[0], close[1]) if close and close[1] in _NUTRIENTS else None


def nutrition_row_spans(text: str) -> tuple[Span, ...]:
    """Trimmed lines that are a nutrient name followed only by its amounts, with or without a heading.

    After an ingredient or allergen heading, "Sugar 5 g" may be a recipe line. Rows there count only when
    at least one of them names something that is not also a food, such as energy.
    """
    plain: list[Span] = []
    after_heading: list[tuple[Span, str]] = []
    active = True
    for line in re.finditer(r"[^\r\n]+", text):
        start, end = _trim(text, *line.span())
        row = text[start:end]
        if _OTHER_SECTION.match(_normalize(row)):
            active = False
        elif _HEADING.match(row):
            active = True
        elif (found := _row_name(text, start, end)) and (
                (_ROW_REST if found[2] in _ALSO_FOODS else _LOOSE_REST).fullmatch(text, found[1], end)):
            if active:
                plain.append((start, end))
            else:
                after_heading.append(((start, end), found[2]))
    if any(name not in _ALSO_FOODS for _, name in after_heading):
        plain.extend(span for span, _ in after_heading)
    return tuple(sorted(plain))


def is_nutrition_header(row: str) -> bool:
    """A nutrition title or column line, such as "Nutrition facts per 100 ml" or "%RDA"."""
    heading = _HEADING.match(row)
    rest = row[heading.end():] if heading else row
    cells = [part for part in re.split(r"[|\t:]", rest) if part.strip(" ()*")]
    if not cells:
        return bool(heading)
    return all(_column(cell, (0, 0)) or _TABLE_LABEL.fullmatch(cell.strip())
               or _header_parts(cell, *_trim(cell, 0, len(cell))) for cell in cells)


def _drop_stray_letter(text: str, span: Span) -> Span:
    match = _STRAY_LETTER.search(text[slice(*span)])
    return (span[0], span[0] + match.start()) if match and re.search(r"\d", text[slice(*span)]) else span


def _row_amounts(text: str, start: int, end: int) -> tuple[list[Span], list[Span]] | None:
    """Split "5g 6% 10g 13%" into amounts and percentages. None means something else is printed there."""
    amounts: list[Span] = []
    percents: list[Span] = []
    while start < end:
        match = _ROW_AMOUNT.match(text, start, end)
        if not match:
            return None
        (percents if match["unit"] == "%" else amounts).append(match.span())
        start = _trim(text, match.end(), end)[0]
    return amounts, percents


def _header_parts(text: str, start: int, end: int) -> list[Span]:
    """Split "Per serving Per container" into columns, only when nothing else is printed on the line."""
    parts: list[Span] = []
    while start < end:
        match = _HEADER_PART.match(text, start, end)
        if not match:
            return []
        parts.append(match.span())
        start = _trim(text, match.end(), end)[0]
    return parts


def _serving_weight(text: str, span: Span) -> Span:
    """The one weight or volume printed beside a household measure, as in "1 cup (255g)"."""
    found = [match.span() for match in _SERVING_WEIGHT.finditer(text, *span)]
    before = text[span[0]:found[0][0]].rstrip() if len(found) == 1 else ""
    return found[0] if len(found) == 1 and not before.endswith(("<", ">", "=", "≤", "≥", "~", "≈", "-", "–", "+", "x", "×")) else span


def _column(text: str, span: Span) -> _Column | None:
    text = _normalize(text).casefold().strip(" :()*")
    # Decimal digits may be printed in Telugu or Devanagari.
    text = "".join(str(int(ch)) if ch.isdecimal() else ch for ch in text)
    if _DAILY.fullmatch(text):
        return _Column("unknown", "daily_value", span)
    text = text.removeprefix("amount ")
    for basis, pattern in _BASES:
        if re.fullmatch(pattern, text):
            return _Column(basis, "nutrient", span)
    return None


def _cells(text: str, start: int, end: int) -> list[Span]:
    if "|" in text[start:end]:
        if text[start] == "|" and text[end - 1] == "|":
            start, end = start + 1, end - 1
        separators = re.compile(r"\|")
    elif "\t" in text[start:end]:
        separators = re.compile(r"\t")
    elif ";" in text[start:end]:
        separators = re.compile(";")
    else:
        separators = _SEPARATORS
    cells = []
    for separator in separators.finditer(text, start, end):
        cells.append(_trim(text, start, separator.start()))
        start = separator.end()
    cells.append(_trim(text, start, end))
    return cells


def _parse_amount(
    text: str, span: Span, inherited_unit: str | None, dimensions: set[Dimension],
    warnings: list[ParseWarning],
) -> Amount:
    original = text[slice(*span)]
    raw = original.translate(str.maketrans("％", "%"))
    if _normalize(raw).casefold() in _MISSING:
        return Amount(original, span, "missing")
    trace = _TRACE.fullmatch(raw)
    match = trace or _QUANTITY.fullmatch(raw)
    if not match:
        warnings.append(ParseWarning("invalid_amount", span))
        return Amount(original, span, "invalid", original)
    number = original[slice(*match.span("trace" if trace else "number"))]
    unit = original[slice(*match.span("unit"))] if match["unit"] else inherited_unit
    qualifier = None if trace else match["qualifier"]
    needs_check = False
    if not trace and not unit and dimensions == {"mass"} and _G_READ_AS_9.fullmatch(number):
        number, unit, needs_check = number[:-1], "g", True
        warnings.append(ParseWarning("check_this_number", span))
    unit_key = _normalize(unit).casefold() if unit else ""
    if not unit_key and dimensions == {"count"}:
        unit_key = "servings"
    unit_info = _UNITS.get(unit_key)
    if trace and not unit_key:
        return Amount(original, span, "trace", number)
    if unit_info is None or unit_info[0] not in dimensions:
        warnings.append(ParseWarning("ambiguous_or_incompatible_unit", span))
        return Amount(original, span, "invalid", number, unit, qualifier)
    dimension, normalized_unit, factor = unit_info
    if trace:
        return Amount(original, span, "trace", number, unit, dimension=dimension, normalized_unit=normalized_unit)
    if len(number) > 32 or ("," in number and len(number.split(",")[1]) == 3):
        warnings.append(ParseWarning("ambiguous_or_oversized_number", span))
        return Amount(original, span, "invalid", number, unit, qualifier, dimension=dimension)
    value = Decimal(number.replace(",", "."))
    with localcontext() as context:
        context.prec = 40
        normalized = value * factor
    return Amount(original, span, "number", number, unit, qualifier, value, normalized, normalized_unit, dimension, needs_check)


def _dimensions(name: str) -> set[Dimension]:
    if name == "energy":
        return {"energy"}
    if name == "servings_per_packet":
        return {"count"}
    if name in _PACKAGE:
        return {"mass", "volume"}
    return {"mass"}


def _flag_conflicts(
    values: list[NutritionValue], measures: list[PackageMeasure], warnings: list[ParseWarning],
) -> None:
    seen: dict[tuple[str, ...], set[tuple[Decimal | None, str | None, str | None]]] = {}
    records = [
        ((row.nutrient, row.basis, row.kind), row.amount) for row in values
    ] + [((item.name,), item.amount) for item in measures]
    for key, amount in records:
        if amount.status not in ("number", "trace"):
            continue
        signature = (amount.normalized_value, amount.normalized_unit, amount.qualifier)
        previous = seen.setdefault(key, set())
        if previous and signature not in previous:
            warnings.append(ParseWarning("conflicting_values", amount.span))
        previous.add(signature)


def parse_nutrition(text: str) -> NutritionResult:
    """Return ordered evidence with original code-point offsets."""
    if len(text) > MAX_TEXT_LENGTH:
        return NutritionResult(None, None, (), (), (ParseWarning("input_too_long", (0, len(text))),))
    normalized = _normalize(text)
    if not normalized:
        return NutritionResult(text, normalized, (), (), (ParseWarning("empty_input", (0, len(text))),))

    columns: tuple[_Column, ...] = (_Column("unknown", "nutrient"),)
    values: list[NutritionValue] = []
    measures: list[PackageMeasure] = []
    warnings: list[ParseWarning] = []
    active = True
    headed = False
    rows = set(nutrition_row_spans(text))
    for line in re.finditer(r"[^\r\n]+", text):
        if not active and _trim(text, *line.span()) in rows:
            # The rows of an unheaded table printed after the ingredients.
            active = True
            columns = (_Column("unknown", "nutrient"),)
        start, end = line.span()
        if "\t" not in line[0]:
            start, end = _trim(text, start, end)
        if start == end:
            continue
        row = text[start:end]
        if _OTHER_SECTION.match(_normalize(row)):
            active = False
            continue
        heading = _HEADING.match(row)
        if heading:
            active = headed = True
            start, end = _trim(text, start + heading.end(), end)
            if start < end and text[start] in ":：":
                start, end = _trim(text, start + 1, end)
            columns = (_Column("unknown", "nutrient"),)
            if start == end:
                continue
        cells = _cells(text, start, end)
        first = text[slice(*cells[0])]
        label = _LABEL.match(first)
        # Rows such as "-TOTALSUGARS | 14.89" and "TOTALEAT 0g".
        name_length, name = (label.end("name"), _LABELS[label["name"].casefold()]) if label else (0, "")
        if not label and active and not heading:
            if found_name := _row_name(text, start, end):
                start, name_end, name = found_name
                name_length = name_end - start
                cells = _cells(text, start, end)
        if not name:
            if not active or _DAILY_NOTE.search(row):
                continue
            if (not headed and all(col.basis == "unknown" for col in columns) and _BARE_QUANTITY.fullmatch(row)
                    and not re.match(r"\W*100\D", row)):
                continue  # A pack size such as "150 ml" printed alone is not a column.
            header_cells = cells[1:] if _TABLE_LABEL.fullmatch(first) or (not first and len(cells) > 1) else cells
            if len(header_cells) == 1 and len(parts := _header_parts(text, *header_cells[0])) > 1:
                header_cells = parts
                found = [_column(text[slice(*span)], span) for span in parts]
                if sum(col is not None and col.kind == "daily_value" for col in found) > 1:
                    # Each basis has its own percentage column. Only the amounts are read.
                    header_cells = [span for span, col in zip(parts, found, strict=True)
                                    if col is None or col.kind == "nutrient"] or parts[:1]
            candidates = [_column(text[slice(*span)], span) for span in header_cells]
            if (all(col and col.kind == "daily_value" for col in candidates)
                    and any(col.basis != "unknown" for col in columns)):
                continue  # A "% Daily Value" line under "Per serving" adds no new basis.
            header_like = any(_COLUMN_CUE.match(_normalize(text[slice(*span)])) for span in header_cells)
            if any(candidates) or heading or _TABLE_LABEL.fullmatch(first) or header_like:
                basis_keys = {(col.basis, col.kind) for col in candidates if col is not None}
                if len(basis_keys) == len(candidates) and None not in candidates:
                    columns = tuple(col for col in candidates if col is not None)
                else:
                    columns = ()
                    warnings.append(ParseWarning("ambiguous_columns", (start, end)))
            continue

        name_span = (cells[0][0], cells[0][0] + name_length)
        original_name = text[slice(*name_span)]
        if not active and name not in _PACKAGE:
            continue
        field_start, field_end = name_span[1], cells[0][1]
        field_unit = _FIELD_UNIT.match(text[field_start:field_end])
        inherited_unit = field_unit[1] if field_unit else None
        if field_unit:
            field_start += field_unit.end()
        field_start, _ = _trim(text, field_start, field_end)
        if field_start < field_end and text[field_start] in ":：":
            field_start += 1
        inline = _trim(text, field_start, field_end)
        data = ([inline] if inline[0] != inline[1] or len(cells) == 1 else []) + cells[1:]
        if name in _PACKAGE:
            if len(data) != 1:
                warnings.append(ParseWarning("ambiguous_package_measure", (start, end)))
                continue
            expected = _NET_DIMENSIONS.get(original_name.casefold())
            if name == "serving_size":
                data[0] = _serving_weight(text, data[0])
            # Retain the recognized printed dimension so the evidence can show the mismatch.
            dimensions = {info[0] for info in _UNITS.values()} if expected else _dimensions(name)
            amount = _parse_amount(text, data[0], inherited_unit, dimensions, warnings)
            measure = PackageMeasure(name, original_name, name_span, amount, expected)
            if measure.has_unit_conflict:
                warnings.append(ParseWarning("contradictory_package_unit", amount.span))
            measures.append(measure)
            continue
        data = [_drop_stray_letter(text, span) for span in data]
        row_columns = columns
        if inherited_unit is None and original_name.casefold() in _CALORIES:
            inherited_unit = "kcal"
        plain = not any(separator in row for separator in "|;\t")
        found = _row_amounts(text, *_drop_stray_letter(text, _trim(text, field_start, end))) if plain and columns else None
        if found and len(found[0]) + len(found[1]) > 1:
            # Amounts follow the printed column order. Percentages are never used as amounts.
            amounts, percents = found
            row_columns = tuple(col for col in columns if col.kind == "nutrient")
            data = amounts
            if len(percents) == 1 and len(amounts) == len(row_columns) == 1:
                row_columns += (next((col for col in columns if col.kind == "daily_value"),
                                     _Column("unknown", "daily_value")),)
                data = amounts + percents
        if not row_columns or len(data) != len(row_columns):
            warnings.append(ParseWarning("ambiguous_columns", (start, end)))
            continue
        for index, (column, span) in enumerate(zip(row_columns, data, strict=True)):
            units = {"percent"} if column.kind == "daily_value" else _dimensions(name)
            unit = "%" if column.kind == "daily_value" else inherited_unit
            if span[0] == span[1]:
                # Empty delimited cells still occupy their printed column.
                amount = Amount("", span, "missing")
            else:
                amount = _parse_amount(text, span, unit, units, warnings)
            values.append(NutritionValue(
                name, original_name, name_span, column.basis, column.kind, index, column.span, amount,
            ))
            if column.kind == "nutrient" and column.basis == "unknown":
                warnings.append(ParseWarning("unknown_basis", span))
            if (name == "sodium" and column.basis == "per_100_ml" and amount.normalized_value is not None
                    and amount.normalized_value > _HIGH_DRINK_SODIUM):
                # The printed number is kept. A lost decimal point is never guessed.
                warnings.append(ParseWarning("check_number_on_pack", span))

    _flag_conflicts(values, measures, warnings)
    if not values and not measures:
        warnings.append(ParseWarning("no_nutrition_values", (0, len(text))))
    return NutritionResult(text, normalized, tuple(values), tuple(measures), tuple(warnings))
