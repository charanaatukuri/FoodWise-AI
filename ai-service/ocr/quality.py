"""Judge recognised text: which words look real, and whether a whole result is junk."""

import json
import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

_DATA = Path(__file__).resolve().parents[1] / "ingredients"
# Words printed on food packets that are not ingredient names.
_PACKET_WORDS = """
about above added address adult allergen allergens allergy amount and any approx are artificial available away bar batch
before best beverage beverages biscuit biscuits bottle box brand break by calcium calories can carbohydrate carbohydrates
care case chilled children cholesterol code cold colour color colours colors complaints company consume consumer contact
contain container contains content contents cool country cup customer daily date day days delicious details diet dietary dispose
does drink dry each eat email energy exp expiry fat fats fibre fiber flavour flavor flavours flavors food foods for free
fresh from fssai gram grams gluten has have healthy hygienic india indian information ingredient ingredients instructions
iron keep kcal label less licence license limited litre lot ltd made manufactured manufacturer marketed may mfd mfg minerals
mix monounsaturated months more mrp natural net not nutrition nutritional nutrients nuts of office once only open opened
opening orange original our pack package packaged packaging packed packet per percent permitted pkd place please polyunsaturated
powder preparation preservatives price private processed processing produced product products protein proteins pvt quality
quantity rda ready reach recommended recyclable refrigerate registered regulator saturated see serve served serving servings
shake size snack sodium store stored suitable sugar sugars sunlight synthetic tax taxes taste tear temperature than the
this total toll trace traces trans under unit use used vegetarian value values visit vitamin vitamins warm warning water
website weight well when with within without year you your
""".split()
_VOWEL = re.compile(r"[aeiouy]", re.I)
_LATIN, _TELUGU, _DEVANAGARI = "latin", "telugu", "devanagari"
MOSTLY_REAL = 0.5
_ENOUGH_LETTERS, _SURE = 15, 80.0


@dataclass(frozen=True)
class Word:
    text: str
    confidence: float
    height: int
    line: tuple[int, int, int, int]


@dataclass(frozen=True)
class Reading:
    """One pass of the text reader."""
    words: tuple[Word, ...]
    # Printed letters in real words, divided by all letters. None when there are no letters.
    real_share: float | None
    real_letters: int
    confidence: float
    # Confidence in Telugu and Devanagari words only.
    script_confidence: float | None

    @property
    def text(self) -> str:
        lines: list[str] = []
        previous = None
        for word in self.words:
            if previous is None or word.line != previous:
                if previous is not None and word.line[:3] != previous[:3]:
                    lines.append("")
                lines.append(word.text)
            else:
                lines[-1] += " " + word.text
            previous = word.line
        return "\n".join(lines)

    @property
    def readable(self) -> bool:
        if self.real_share is not None:
            # One short word can appear in a photo of nothing, so a small result must also be certain.
            sure = self.real_letters >= _ENOUGH_LETTERS or self.confidence >= _SURE
            return self.real_share >= MOSTLY_REAL and sure
        # A date or a code alone has no letters.
        return any(word.confidence >= 70 and sum(map(str.isdigit, word.text)) >= 2 for word in self.words)


@lru_cache(maxsize=1)
def vocabulary() -> frozenset[str]:
    """Lower-case words from the bundled ingredient names, with common packet words."""
    names: list[str] = list(_PACKET_WORDS)
    try:
        catalog = json.loads((_DATA / "catalog_v1.json").read_text(encoding="utf-8"))
        for record in catalog["records"]:
            names.append(record["canonical_name"])
            for aliases in record["aliases"].values():
                names += aliases
        for entry in json.loads((_DATA / "off_taxonomy_v1.json").read_text(encoding="utf-8"))["entries"]:
            names += [*entry[1].values(), *entry[2]]
    except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError):
        pass  # The packet words and the confidence rule still work.
    return frozenset(part for name in names for part in _parts(name) if len(part) >= 3)


def _parts(text: str) -> list[str]:
    return re.split(r"[^\w\u0900-\u097f\u0c00-\u0c7f]+", unicodedata.normalize("NFC", text).casefold())


def script_of(text: str) -> str | None:
    """The one script used by the letters. None for no letters, or for a mixture."""
    found = set()
    for char in text:
        if "\u0c00" <= char <= "\u0c7f":
            found.add(_TELUGU)
        elif "\u0900" <= char <= "\u097f":
            found.add(_DEVANAGARI)
        elif char.isalpha():
            found.add(_LATIN)
    return found.pop() if len(found) == 1 else None


def _letters(text: str) -> int:
    # Vowel signs in Indian scripts are marks, not letters, but they are part of the word.
    return sum(char.isalpha() or unicodedata.category(char) in {"Mn", "Mc"} for char in text)


def is_real(word: Word) -> bool:
    """A known word, or a well-formed one that the reader is sure about, such as a brand name."""
    parts = [part for part in _parts(word.text) if part]
    if not parts or (script := script_of(word.text)) is None:
        return False
    if word.confidence >= 40 and any(len(part) >= 3 and part in vocabulary() for part in parts):
        return True
    longest = max(parts, key=len)
    if script != _LATIN:
        return word.confidence >= 75 and _letters(longest) >= 2 and not any(map(str.isdigit, longest))
    if word.confidence >= 90 and len(longest) <= 3:
        return True  # "INS", "to", "2g".
    return word.confidence >= 80 and len(longest) >= 4 and longest.isalpha() and bool(_VOWEL.search(longest))


def count_known(words: tuple[Word, ...]) -> float:
    """Evidence for a direction: known or sure words of three letters or more, weighted by confidence."""
    return sum(word.confidence / 100 for word in words
               if word.confidence >= 50 and _letters(word.text) >= 3 and is_real(word))


def judge(words: tuple[Word, ...]) -> Reading:
    total = real = weighted = 0.0
    script_total = script_weighted = 0.0
    for word in words:
        letters = _letters(word.text)
        if not letters:
            continue
        total += letters
        weighted += letters * word.confidence
        real += letters if is_real(word) else 0
        if script_of(word.text) != _LATIN:
            script_total += letters
            script_weighted += letters * word.confidence
    return Reading(
        words, real / total if total else None, int(real), weighted / total if total else 0.0,
        script_weighted / script_total if script_total else None,
    )


def parse_tsv(output: str) -> tuple[Word, ...]:
    words = []
    for row in output.splitlines():
        cells = row.split("\t")
        if len(cells) != 12 or cells[0] != "5" or not cells[11].strip():
            continue
        try:
            place = [int(cell) for cell in cells[1:10]]
            words.append(Word(cells[11].strip(), max(0.0, float(cells[10])), place[8], tuple(place[:4])))
        except ValueError:
            continue
    return tuple(words)
