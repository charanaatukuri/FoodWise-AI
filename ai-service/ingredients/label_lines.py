"""Find label lines that are never ingredients: nutrition rows, contact details, addresses, dates and quantities."""

import re
from functools import lru_cache

from nutrition.parser import is_nutrition_header, nutrition_row_spans

from .catalog import CatalogValidationError, IngredientCatalog, load_catalog
from .parser import _CODE, _PERCENT, Span, _normalize, _trim
from .recognised import recognised_tier, strip_descriptors

# Photo text often loses the spaces between words, so they are optional here.
_ADMIN = re.compile(
    r"(?<!\w)(?:mfg\w*|mfd\w*|mktd\w*|manufactur\w*|marketed\w*|address|fssai\w*|lic|licen[cs]e|contact|consumers?"
    r"|customers?|helpline|care|batch|mrp|m\.r\.p|usp|expiry|exp|pkd|best\s*before|use\s*by|toll[\s-]*free|e-?mail"
    r"|net\s*(?:quantity|qty|weight|wt|volume|vol)|based\s*on\s*(?:an?\s*)?2[,.]?000(?:\s*k?cal\w*)?)(?![^\W\d_])"
    r"|(?<![\w.+-])[\w.+-]+@\w|www\.\S+"
    r"|(?<!\w)(?:నికర (?:పరిమాణం|బరువు)|తయారీదారు|చిరునామా|బ్యాచ్|గడువు తేదీ|వినియోగదారుల"
    r"|शुद्ध (?:मात्रा|वजन|वज़न)|निर्माता|विपणन|पता\s*:|बैच|समाप्ति तिथि|ग्राहक सेवा|उपभोक्ता)"
    # Ten or more digits are a phone or licence number. Six together are a PIN code.
    r"|(?<![\w.])\+?\d(?:[ \t-]?\d){9,}(?!\w)|(?<![\w.])[1-9]\d{5}(?![\w.]\d|\w)|[-–][ \t]*[1-9]\d{2}[ \t]\d{3}(?!\w)",
    re.IGNORECASE,
)
# The lines after one of these are usually the rest of a name and address.
_ADDRESS_START = re.compile(
    r"(?<!\w)(?:(?:mfg|mfd|mktd|manufactured|marketed|packed|imported|distributed)\b[^\r\n]{0,24}?\bby\b|marketed\b"
    r"|manufacturer|address|తయారీదారు|చిరునామా|निर्माता|पता\s*:)", re.IGNORECASE,
)
_BARE_QUANTITY = re.compile(
    r"\W*\d+(?:[.,]\d+)?\s*(?:ml|l|litres?|liters?|g|gm|kg|mg|మి\.?లీ\.?|గ్రా|मि\.?ली\.?|ग्राम)\W*e?\W*", re.IGNORECASE,
)
_ITEM_BREAK = re.compile(r"[,;•·()\[\]]")


@lru_cache(maxsize=1)
def _catalog() -> IngredientCatalog | None:
    try:
        return load_catalog()
    except (CatalogValidationError, OSError):
        return None


def _known(item: str) -> bool:
    """A whole list item that names an ingredient. Single words inside an address never count."""
    name = _normalize(_PERCENT.sub(" ", item)).strip(" .:।")
    if not name:
        return False
    if _CODE.fullmatch(name):
        return True
    tier, catalog = recognised_tier(), _catalog()
    if tier and tier.lookup_name(name):
        return True
    return bool(catalog and any(catalog.lookup_name(form).matches for form in (name, strip_descriptors(name)) if form))


def _items(text: str) -> tuple[int, int]:
    """How many list items are printed, and how many of them are known ingredients."""
    items = [item for item in _ITEM_BREAK.split(text) if item.strip()]
    return len(items), sum(map(_known, items))


def _looks_like_list(text: str) -> bool:
    count, known = _items(text)
    return count > 1 and known > 0


def non_ingredient_spans(text: str, section: Span, headed: bool) -> list[Span]:
    """Parts of a section to leave out. Offsets index the text given."""
    start, end = section
    rows = set(nutrition_row_spans(text))
    dropped: list[Span] = []
    kept: list[Span] = []
    in_address = False
    for line in re.finditer(r"[^\r\n]+", text):
        first, last = _trim(text, max(line.start(), start), min(line.end(), end))
        if first >= last:
            continue
        row = text[first:last]
        if (_trim(text, *line.span()) in rows or is_nutrition_header(row) or _BARE_QUANTITY.fullmatch(row)):
            dropped.append((first, last))
            continue
        marker = _ADMIN.search(row)
        if marker:
            in_address = bool(_ADDRESS_START.search(row))
            before = row[:marker.start()]
            # "Sugar, salt. MRP Rs 20" and "Ingredients: sugar, salt MFG BY ..." keep the list before the notice.
            if (headed and first == start) or _looks_like_list(before):
                stop = max(before.rfind(mark) for mark in ".;।|")
                cut = first + (stop + 1 if stop >= 0 and _looks_like_list(before[:stop]) else marker.start())
                if text[first:cut].strip(" \t.,;:|-"):
                    kept.append((first, cut))
                    dropped.append((cut, last))
                    continue
            dropped.append((first, last))
            continue
        if in_address:
            if not _items(row)[1]:
                dropped.append((first, last))
                continue
            in_address = False
        kept.append((first, last))
    if headed or not dropped:
        return dropped

    # Without a heading, only lines that look like a list are ingredients. Product names and slogans are not.
    blocks: list[list[Span]] = [[]]
    ignored = set(dropped)
    for span in sorted([*dropped, *kept]):
        if span in ignored:
            blocks.append([])
        else:
            blocks[-1].append(span)
    blocks = [block for block in blocks if block]
    printed = [text[block[0][0]:block[-1][1]] for block in blocks]
    if not any(map(_looks_like_list, printed)):
        return [*dropped, *kept]
    for block, content in zip(blocks, printed, strict=True):
        if not _items(content)[1]:
            dropped.extend(block)
    return dropped
