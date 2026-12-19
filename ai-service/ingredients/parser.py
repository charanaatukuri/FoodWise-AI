"""Parse label text without assigning meanings to ingredients or additive codes."""

import re
import unicodedata
from dataclasses import dataclass
from decimal import Decimal
from typing import Literal

MAX_TEXT_LENGTH = 16_384
MAX_NESTING = 8
_PUNCTUATION = str.maketrans("，（）％：", ",()%:")
_INGREDIENTS = r"ingredient list|list of ingredients|ingredients?|lngredients|ingredlents|composition|घटक सूची|सामग्री सूची|పదార్థాల జాబితా|పదార్థాలు|కావలసిన పదార్థాలు|సామగ్రి|सामग्री|सामग्रियाँ|घटक"
_OTHER_SECTIONS = (
    r"allergy advice|allergy information|పోషక సమాచారం|एलर्जी सलाह|nutrition(?:al)?(?: facts| information| values)?|allergens?(?: advice| information| declaration)?"
    r"|పోషక(?:ాహార)? (?:విలువలు|సమాచారం)|అలెర్జీ (?:సమాచారం|హెచ్చరిక)"
    r"|पोषण(?: संबंधी)? (?:जानकारी|तथ्य|मूल्य)|एलर्जी (?:की जानकारी|सूचना|चेतावनी)"
)
_DECLARATIONS = (
    r"may contain|(?:manufactured|processed) (?:in|on) (?:a |the )?"
    r"(?:facility|equipment)|contains"
)
_HEADING = re.compile(
    rf"(?<!\w)(?:(?P<ingredients>{_INGREDIENTS})|(?P<other>{_OTHER_SECTIONS}))"
    r"(?=[ \t]*:)|^[ \t]*(?:(?P<ingredient_line>" + _INGREDIENTS
    + r")|" + _OTHER_SECTIONS + r")[ \t]*(?=$|\r)",
    re.IGNORECASE | re.MULTILINE,
)
_DECLARATION = re.compile(
    rf"(?:(?<!\S)|(?<=[.;,।]))(?:{_DECLARATIONS})(?!\w)", re.IGNORECASE
)
_POSTFIX_DECLARATION = re.compile(
    r"(?:^|(?<=[.;।\n]))[^\r\n.;।:]*?"
    r"(?:ఉండవచ్చు|కలిగి ఉంది|हो सकता है|हो सकते हैं|शामिल हैं)"
    r"(?=[ \t]*(?:[.;।\r\n]|$))"
)
# A "free from" claim printed on its own after the list. It separates ingredients and is never one itself.
# It stops at a comma or bracket, so nothing after it is lost.
_FREE_FROM = re.compile(
    r"[.;।\r\n]\s*(?:(?:does not contain|doesn't contain|free from|free of|no(?=\s+[^\W\d]))\s+[^\r\n.;।:,()]+"
    r"|[^\r\n.;।:,()]+?(?:[- ]free|\s(?:లేదు|నుండి విముక్తం|नहीं है|से मुक्त)))"
    r"(?=[ \t]*(?:[.;।\r\n,)]|$))",
    re.IGNORECASE,
)
_CODE = re.compile(
    r"(?<!\w)(?P<system>INS|E)[ \t.-]*(?:No\.?[ \t]*)?(?P<number>[0-9]{3,4})"
    r"(?P<suffix>[a-z]|[ \t]*\([ivxlcdm]{1,6}\))?(?![\w(])",
    re.IGNORECASE,
)
# Processing words that do not change which ingredient is named.
DESCRIPTORS = (
    r"refined|edible|iodi[sz]ed|dried|powdered|natural|added"
    r"|रिफाइंड|परिष्कृत|खाद्य|आयोडीन युक्त|आयोडीनयुक्त|सूखा|सूखी|सूखे|प्राकृतिक"
    r"|రిఫైన్డ్|శుద్ధి చేసిన|వంట|అయోడైజ్డ్|ఎండిన|ఎండబెట్టిన|సహజ"
)
_DESCRIPTOR_ONLY = re.compile(rf"(?:{DESCRIPTORS})(?:(?:\s*,\s*|\s+(?:and\s+)?)(?:{DESCRIPTORS}))*", re.I)
# A number without INS or E is a code only alone in the list or after an additive class.
_BARE = r"1?[1-9][0-9]{2}(?:[a-z]|[ \t]*\([ivx]{1,5}\))?"
_BARE_CODE = re.compile(_BARE, re.I)
_CLASS_CODES = re.compile(
    r"(?<!\w)(?:emulsifier|stabili[sz]er|thickener|preservative|antioxidant|sweetener|humectant|sequestrant"
    r"|(?:acidity|ph) regulator|acidulant|flavou?r enhancer|anti[- ]?caking agent|raising agent|leavening agent"
    r"|(?:(?:natural|synthetic|permitted) )*(?:food )?colou?r|firming agent|glazing agent|flour treatment agent"
    r"|पायसीकारक|पायसीकारी|परिरक्षक|अम्लता नियामक|स्टेबलाइज़र|रंग"
    r"|ఎమల్సిఫైయర్|ప్రిజర్వేటివ్|ఆమ్లత నియంత్రకం|స్టెబిలైజర్|రంగు)s?\s*[:\-–]?\s*"
    rf"(?P<codes>{_BARE}(?:\s*(?:&|/|and|మరియు|और)\s*{_BARE})*)"
    r"(?![\w(]|\.\d|\s*(?:%|(?:mg|mcg|g|kg|ml|l|ppm|iu|kcal|kj)\b))", re.I,
)
_PERCENT = re.compile(r"(?<![\w.+,\-−])(?P<value>[+\-−]?\d+(?:[.,]\d+)?)\s*%")
_PERCENT_ONLY = re.compile(r"[+\-−]?\d+(?:[.,]\d+)?\s*%")
_WS = re.compile(r"\s+")

Span = tuple[int, int]


@dataclass(frozen=True)
class ParseWarning:
    code: str
    span: Span


@dataclass(frozen=True)
class AdditiveCode:
    system: Literal["INS", "E"]
    number: str
    suffix: str | None
    original_text: str
    span: Span


@dataclass(frozen=True)
class Ingredient:
    name: str
    original_text: str
    normalized_text: str
    span: Span
    percentages: tuple[Decimal, ...]
    additive_codes: tuple[AdditiveCode, ...]
    children: tuple["Ingredient", ...]


@dataclass(frozen=True)
class ParseResult:
    original_text: str | None
    normalized_text: str | None
    section_span: Span | None
    ingredients: tuple[Ingredient, ...]
    warnings: tuple[ParseWarning, ...]


def _normalize(text: str) -> str:
    return _WS.sub(" ", unicodedata.normalize("NFC", text.translate(_PUNCTUATION))).strip()


def _trim(text: str, start: int, end: int) -> Span:
    while start < end and text[start].isspace():
        start += 1
    while end > start and text[end - 1].isspace():
        end -= 1
    return start, end


def _find_section(text: str, warnings: list[ParseWarning]) -> Span:
    # Matching punctuation is length-preserving. NFC is only used for display.
    events = [
        (match.start(), match.end(), bool(match["ingredients"] or match["ingredient_line"]))
        for match in _HEADING.finditer(text)
    ]
    events.extend((match.start(), match.end(), False) for match in _DECLARATION.finditer(text))
    events.extend((match.start(), match.end(), False) for match in _POSTFIX_DECLARATION.finditer(text))
    # Printed end-of-panel notices also occur without a colon.
    events.extend((m.start(), m.end(), False) for m in re.finditer(
        r"^[ \t]*(?:suitable for vegetarians|storage instructions|directions for use|"
        r"allergy advice|allergen information)(?=\s|:|$)", text, re.I | re.M))
    events.sort()
    headings = [event for event in events if event[2]]
    if headings:
        _, start, _ = headings[0]
        while start < len(text) and text[start] in " \t:":
            start += 1
        if len(headings) > 1:
            warnings.append(ParseWarning("multiple_ingredient_sections", headings[1][:2]))
    else:
        start = 0
        warnings.append(ParseWarning("missing_ingredient_heading", (0, 0)))
    end = next((offset for offset, _, _ in events if offset >= start), len(text))
    start, end = _trim(text, start, end)
    if end > start and text[end - 1] in ".;।":
        end -= 1
    return _trim(text, start, end)


class _SectionParser:
    def __init__(self, original: str, text: str, warnings: list[ParseWarning]) -> None:
        self.original = original
        self.text = text
        self.warnings = warnings
        self.closing: dict[int, int] = {}
        self.claims: dict[int, int] = {}
        self.dropped: dict[int, int] = {}

    def separate(self, index: int, start: int, end: int) -> None:
        """A bracket without a partner becomes a separator, so no name around it is lost or joined to another."""
        before, after = self.text[start:index].rstrip(), self.text[index + 1:end].lstrip()
        # Beside a separator, bracket or edge there is nothing to separate.
        needed = before and after and before[-1] not in ",;•·([" and after[0] not in ",;•·)]"
        self.text = self.text[:index] + ("," if needed else " ") + self.text[index + 1:]

    def validate_parentheses(self, start: int, end: int) -> bool:
        """Pair the brackets. Returns False only when they are nested too deeply to read."""
        openings: list[int] = []
        unpaired: list[int] = []
        for index in range(start, end):
            char = self.text[index]
            if char in "([":
                openings.append(index)
                if len(openings) > MAX_NESTING:
                    self.warnings.append(ParseWarning("nesting_limit", (index, index + 1)))
                    return False
            elif char in ")]":
                if not openings or self.text[openings[-1]] != {")": "(", "]": "["}[char]:
                    self.warnings.append(ParseWarning("unmatched_closing_parenthesis", (index, index + 1)))
                    unpaired.append(index)
                else:
                    self.closing[openings.pop()] = index
        self.warnings.extend(ParseWarning("unclosed_parenthesis", (index, index + 1)) for index in openings)
        for index in (*unpaired, *openings):
            self.separate(index, start, end)
        return True

    def parse_list(self, start: int, end: int) -> tuple[Ingredient, ...]:
        ingredients: list[Ingredient] = []
        decimal_commas = {
            match.start("value") + match["value"].index(",")
            for match in _PERCENT.finditer(self.text, start, end)
            if "," in match["value"]
        }
        token_start = index = start
        after_claim = False
        while index < end:
            if index in self.claims:
                if not (after_claim or index in self.dropped) or self.text[token_start:index].strip():
                    self.append_token(ingredients, token_start, index)
                index = self.claims[index]
                while index < end and (self.text[index].isspace() or self.text[index] in ".;।"):
                    if index in self.claims:
                        break
                    index += 1
                if index < end and self.text[index] == ",":
                    index += 1
                token_start = index
                after_claim = True
                continue
            if index in self.closing:
                index = self.closing[index]
            elif ((self.text[index] in ",;•·" and index not in decimal_commas)
                  or (self.text[index] in "-–—" and start < index < end - 1
                      and self.text[index - 1].isspace() and self.text[index + 1].isspace())):
                self.append_token(ingredients, token_start, index)
                token_start = index + 1
                after_claim = False
            index += 1
        if not after_claim or self.text[token_start:end].strip():
            self.append_token(ingredients, token_start, end)
        return tuple(ingredients)

    def append_token(self, ingredients: list[Ingredient], start: int, end: int) -> None:
        start, end = _trim(self.text, start, end)
        if start == end:
            self.warnings.append(ParseWarning("empty_ingredient", (start, end)))
            return
        ingredients.append(self.parse_token(start, end))

    def grouped_codes(self, start: int, end: int) -> list[Ingredient]:
        """A shared prefix is meaningful only inside a printed list of additive codes."""
        content = self.text[start:end]
        if "," not in content or not re.match(r"\s*(?:(?:INS|E)\s*)?[-0-9]", content, re.I):
            return []
        # Bare numbers, as in "raising agents [500(ii), 503(ii)]", are read as INS.
        scheme = "INS" if all(_BARE_CODE.fullmatch(part.strip()) for part in content.split(",")) else ""
        nodes = []
        for part in content.split(","):
            first, last = _trim(self.text, start, start + len(part))
            token = self.text[first:last]
            explicit = _CODE.fullmatch(token)
            match = explicit or _CODE.fullmatch(scheme + token)
            if match is None:
                return []
            scheme = match["system"].upper()
            original = self.original[first:last]
            code = AdditiveCode(scheme, match["number"], (match["suffix"] or "").strip().lower() or None,
                                original, (first, last))
            nodes.append(Ingredient("", original, _normalize(original), (first, last), (), (code,), ()))
            start += len(part) + 1
        return nodes

    def parse_token(self, start: int, end: int) -> Ingredient:
        children: list[Ingredient] = []
        code_parentheses = {
            opening
            for match in _CODE.finditer(self.text, start, end)
            if (opening := self.text.find("(", match.start(), match.end())) != -1
        }
        # "331(iii)" alone is one code. Its Roman numeral is not an ingredient.
        if _BARE_CODE.fullmatch(self.text[start:end]) and (opening := self.text.find("(", start, end)) != -1:
            code_parentheses.add(opening)
        # Mask nested lists with spaces to preserve absolute source offsets.
        own = list(self.text[start:end])
        index = start
        while index < end:
            if index not in self.closing:
                index += 1
                continue
            close = self.closing[index]
            if index not in code_parentheses:
                content = self.text[index + 1:close].strip()
                if _PERCENT_ONLY.fullmatch(content) or _CODE.fullmatch(content):
                    own[index - start] = own[close - start] = " "
                elif _BARE_CODE.fullmatch(content) and _CLASS_CODES.search(f"{self.text[start:index]} {content}"):
                    own[index - start] = own[close - start] = " "
                elif _DESCRIPTOR_ONLY.fullmatch(content):
                    own[index - start:close + 1 - start] = " " * (close + 1 - index)
                else:
                    parsed = self.grouped_codes(index + 1, close) or self.parse_list(index + 1, close)
                    if len(parsed) == 1:
                        self.warnings.append(ParseWarning("ambiguous_parenthetical", (index, close + 1)))
                    children.extend(parsed)
                    own[index - start:close + 1 - start] = " " * (close + 1 - index)
            index = close + 1

        local = "".join(own)
        percentages: list[Decimal] = []
        for match in _PERCENT.finditer(local):
            raw = match["value"].replace(",", ".").replace("−", "-")
            span = (start + match.start(), start + match.end())
            if len(raw) <= 32 and 0 <= (value := Decimal(raw)) <= 100:
                percentages.append(value)
            else:
                self.warnings.append(ParseWarning("invalid_percentage", span))
        if len(percentages) > 1:
            self.warnings.append(ParseWarning("multiple_percentages", (start, end)))

        codes: list[AdditiveCode] = []
        for match in _CODE.finditer(local):
            first, last = start + match.start(), start + match.end()
            suffix = match["suffix"]
            codes.append(AdditiveCode(
                "INS" if match["system"].upper() == "INS" else "E",
                match["number"], suffix.strip().lower() if suffix else None,
                self.original[first:last], (first, last),
            ))
        if not codes:
            trimmed = local.strip()
            bare = ([(local.index(trimmed), trimmed)] if _BARE_CODE.fullmatch(trimmed) else [
                (match.start("codes") + code.start(), code.group())
                for match in _CLASS_CODES.finditer(local) for code in _BARE_CODE.finditer(match["codes"])
            ])
            for offset, token in bare:
                number = re.match(r"[0-9]+", token).group()
                first, last = start + offset, start + offset + len(token)
                codes.append(AdditiveCode("INS", number, token[len(number):].strip().lower() or None,
                                          self.original[first:last], (first, last)))
        name = _normalize(_PERCENT.sub(" ", local))
        if not name:
            self.warnings.append(ParseWarning("missing_ingredient_name", (start, end)))
        original = self.original[start:end]
        return Ingredient(
            name, original, _normalize(original), (start, end),
            tuple(percentages), tuple(codes), tuple(children),
        )


def parse_ingredients(text: str) -> ParseResult:
    """Parse one ingredient section. Spans index the original Python string."""
    if len(text) > MAX_TEXT_LENGTH:
        return ParseResult(None, None, None, (), (ParseWarning("input_too_long", (0, len(text))),))
    normalized = _normalize(text)
    if not normalized:
        return ParseResult(text, normalized, None, (), (ParseWarning("empty_input", (0, len(text))),))

    warnings: list[ParseWarning] = []
    matching_text = text.translate(_PUNCTUATION)
    start, end = _find_section(matching_text, warnings)
    headed = all(warning.code != "missing_ingredient_heading" for warning in warnings)
    # Imported here because the nutrition parser it uses shares this module's helpers.
    from .label_lines import non_ingredient_spans
    dropped = non_ingredient_spans(matching_text, (start, end), headed)
    for first, last in dropped:
        # Spaces keep every offset valid.
        matching_text = matching_text[:first] + " " * (last - first) + matching_text[last:]
    start, end = _trim(matching_text, start, end)
    if dropped and end > start and matching_text[end - 1] in ".;।":
        start, end = _trim(matching_text, start, end - 1)
    if not headed and start == end:
        warnings.append(ParseWarning("no_ingredient_list", (0, len(text))))
    parser = _SectionParser(text, matching_text, warnings)
    parser.dropped = dict(dropped)
    ingredients = ()
    if start == end:
        warnings.append(ParseWarning("empty_ingredient_section", (start, end)))
    elif parser.validate_parentheses(start, end):
        parser.claims = {match.start(): match.end() for match in _FREE_FROM.finditer(matching_text, start, end)}
        parser.claims |= parser.dropped
        ingredients = parser.parse_list(start, end)
    return ParseResult(text, normalized, (start, end), ingredients, tuple(warnings))
