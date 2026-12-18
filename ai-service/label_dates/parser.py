"""Read printed label dates without treating them as proof of food safety.

Every result is a proposal. The person using the app must confirm it.
Spans index the original string.
"""

import re
from calendar import monthrange
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from ingredients.parser import MAX_TEXT_LENGTH, ParseWarning, Span

DateKind = Literal["expiry", "use_by", "best_before", "manufactured", "packed"]
Unit = Literal["days", "weeks", "months", "years"]
END_KINDS = {"expiry", "use_by", "best_before"}
_LOOKAHEAD = 60

# One-to-one replacement keeps every span valid.
_DIGITS = str.maketrans("०१२३४५६७८९౦౧౨౩౪౫౬౭౮౯", "01234567890123456789")
_NOT_A_DATE = r"(?![ \t.]*(?:by|in|at|for|under|lic)\b)"
_HEADING = re.compile(
    r"(?<!\w)(?:"
    r"(?P<best_before>best[ \t]+before(?:[ \t]+(?:end|date))?|bbe?(?!\w)|"
    r"सर्वोत्तम उपयोग|ఉత్తమ వినియోగ తేదీ)"
    r"|(?P<use_by>(?:use|consume)[ \t-]+(?:by|before)(?:[ \t]+date)?)"
    r"|(?P<expiry>date[ \t]+of[ \t]+expiry|expiry(?:[ \t]+date)?|expires(?:[ \t]+on)?|"
    r"exp(?!\w)\.?(?:[ \t]*(?:date|dt)\b\.?)?|समाप्ति तिथि|గడువు తేదీ)"
    r"|(?P<manufactured>(?:date[ \t]+of[ \t]+)?(?:manufacturing|manufactured|manufacture)(?!\w)" + _NOT_A_DATE +
    r"(?:[ \t]+(?:date|on)\b)?|(?:mfg|mfd)(?!\w)\.?" + _NOT_A_DATE + r"(?:[ \t]*(?:date|dt|on)\b\.?)?|"
    r"निर्माण तिथि|తయారీ తేదీ)"
    r"|(?P<packed>(?:date[ \t]+of[ \t]+)?(?:packaging|packing|packed)(?!\w)" + _NOT_A_DATE +
    r"(?:[ \t]+(?:date|on)\b)?|(?:pkd|pkg)(?!\w)\.?" + _NOT_A_DATE + r"(?:[ \t]*(?:date|dt|on)\b\.?)?|"
    r"पैकिंग तिथि|ప్యాకింగ్ తేదీ)"
    r")", re.IGNORECASE,
)
_WORDS = {word: number for number, word in enumerate(
    "one two three four five six seven eight nine ten eleven twelve".split(), 1
)} | {"fifteen": 15, "eighteen": 18}
_DURATION = re.compile(
    r"^[\s:.\-]*(?:within[ \t]+)?(?P<amount>\d{1,3}|" + "|".join(sorted(_WORDS, key=len, reverse=True)) + r")"
    r"[ \t]*(?P<unit>day|week|month|year)s?\b(?P<link>\s+(?:from|of|after)\s+(?:the\s+)?)?",
    re.IGNORECASE,
)
_MONTHS = {name: number for number, name in enumerate(
    "jan feb mar apr may jun jul aug sep oct nov dec".split(), 1
)}
_MONTH = (r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|"
          r"sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)")
_SEP = r"[ \t]*[/.\-][ \t]*"
_TEXT_SEP = r"[ \t./,'’\-]*"
_START = r"(?<![\w/])"
_END = r"(?!\d|[/\-.]\d)"
_DATE = re.compile(
    rf"{_START}(?:"
    rf"(?P<iso_y>20\d{{2}}){_SEP}(?P<iso_m>\d{{1,2}}){_SEP}(?P<iso_d>\d{{1,2}})"
    rf"|(?P<a>\d{{1,2}}){_SEP}(?P<b>\d{{1,2}}){_SEP}(?P<y>\d{{4}}|\d{{2}})"
    rf"|(?P<td>\d{{1,2}})(?:st|nd|rd|th)?{_TEXT_SEP}(?P<tm>{_MONTH}){_TEXT_SEP}(?P<ty>\d{{4}}|\d{{2}})"
    rf"|(?P<um>{_MONTH})[ \t]+(?P<ud>\d{{1,2}})(?:st|nd|rd|th)?,?[ \t]+(?P<uy>\d{{4}})"
    rf"|(?P<mm>{_MONTH}){_TEXT_SEP}(?P<my>\d{{4}}|\d{{2}})"
    rf"|(?P<nm>\d{{1,2}}){_SEP}(?P<ny>\d{{4}}|\d{{2}})"
    rf"){_END}", re.IGNORECASE,
)


@dataclass(frozen=True)
class LabelDate:
    kind: DateKind
    status: Literal["read", "calculated", "unreadable"]
    date: date | None
    precision: Literal["day", "month"] | None
    # True when 09/04 could also be read as 4 September.
    order_assumed: bool
    duration_amount: int | None
    duration_unit: Unit | None
    duration_from: DateKind | None
    original_text: str
    span: Span


@dataclass(frozen=True)
class LabelDateResult:
    dates: tuple[LabelDate, ...]
    warnings: tuple[ParseWarning, ...]


@dataclass(frozen=True)
class _Found:
    value: date | None
    precision: Literal["day", "month"]
    order_assumed: bool
    end: int


def _year(text: str) -> int:
    return int(text) if len(text) == 4 else 2000 + int(text)


def _build(year: int, month: int, day: int) -> date | None:
    try:
        return date(year, month, day) if 2000 <= year <= 2099 else None
    except ValueError:
        return None


def _month_date(year: int, month: int, kind: DateKind) -> date | None:
    """A month alone means its last day for an end date and its first day otherwise."""
    if not (1 <= month <= 12 and 2000 <= year <= 2099):
        return None
    return date(year, month, monthrange(year, month)[1] if kind in END_KINDS else 1)


def _read(match: re.Match[str], kind: DateKind) -> _Found:
    get, end = match.group, match.end()
    if get("iso_y"):
        return _Found(_build(int(get("iso_y")), int(get("iso_m")), int(get("iso_d"))), "day", False, end)
    if get("a"):
        first, second, year = int(get("a")), int(get("b")), _year(get("y"))
        if second > 12 >= first:
            # Day-first is impossible here, so the label must be month-first.
            return _Found(_build(year, first, second), "day", False, end)
        return _Found(_build(year, second, first), "day", first <= 12 and first != second, end)
    if get("td"):
        return _Found(_build(_year(get("ty")), _MONTHS[get("tm")[:3].lower()], int(get("td"))), "day", False, end)
    if get("um"):
        return _Found(_build(int(get("uy")), _MONTHS[get("um")[:3].lower()], int(get("ud"))), "day", False, end)
    if get("mm"):
        return _Found(_month_date(_year(get("my")), _MONTHS[get("mm")[:3].lower()], kind), "month", False, end)
    return _Found(_month_date(_year(get("ny")), int(get("nm")), kind), "month", False, end)


def _add(start: date, amount: int, unit: Unit) -> date | None:
    if unit in {"days", "weeks"}:
        return start + timedelta(days=amount * (7 if unit == "weeks" else 1))
    months = start.month - 1 + amount * (12 if unit == "years" else 1)
    year, month = start.year + months // 12, months % 12 + 1
    return _build(year, month, min(start.day, monthrange(year, month)[1])) if year <= 2099 else None


def parse_label_dates(text: str) -> LabelDateResult:
    """Find labelled dates. A date with no recognised heading is never guessed at."""
    if len(text) > MAX_TEXT_LENGTH:
        return LabelDateResult((), (ParseWarning("input_too_long", (0, len(text))),))
    source = text.translate(_DIGITS)
    headings = list(_HEADING.finditer(source))
    found: list[LabelDate] = []
    warnings: list[ParseWarning] = []
    linked: set[int] = set()

    def add(kind, start, end, item=None, duration=None, status=None):
        value = item.value if item else None
        amount, unit, base = duration or (None, None, None)
        found.append(LabelDate(
            kind, status or ("read" if value else "unreadable"), value, item.precision if value else None,
            bool(value and item.order_assumed), amount, unit, base, text[start:end].strip(), (start, end),
        ))

    index = 0
    while index < len(headings):
        heading = headings[index]
        kind: DateKind = heading.lastgroup
        group = [heading]
        # "MFG / EXP: 10/10/26 09/04/27" prints two headings before two dates.
        # The base named in "6 months from manufacture" is a reference, so it never pairs.
        while index not in linked and index + len(group) < len(headings) and re.fullmatch(
            r"[\s/&,.:|\-]*", source[group[-1].end():headings[index + len(group)].start()]
        ):
            group.append(headings[index + len(group)])
        after = index + len(group)
        boundary = headings[after].start() if after < len(headings) else len(source)
        start = group[-1].end()
        stop = min(boundary, start + _LOOKAHEAD)

        if len(group) == 1 and kind in END_KINDS and (duration := _DURATION.match(source[start:stop])):
            raw = duration["amount"].lower()
            base = None
            if duration["link"] and after < len(headings) and not source[start + duration.end():boundary].strip():
                base = headings[after].lastgroup
                linked.add(after)
            end = headings[after].end() if base else start + duration.end()
            add(kind, heading.start(), end,
                duration=(int(raw) if raw.isdigit() else _WORDS[raw], duration["unit"].lower() + "s", base))
        else:
            # Search past the stop so a date crossing it is never cut short.
            matches = [item for item in _DATE.finditer(source, start, boundary) if item.start() < stop]
            kinds = [item.lastgroup for item in group]
            if len(group) == 1:
                if matches:
                    item = _read(matches[0], kind)
                    add(kind, heading.start(), item.end, item)
                elif index not in linked:
                    add(kind, heading.start(), heading.end())
            elif len(matches) == len(group):
                for member, match in zip(group, matches):
                    add(member.lastgroup, heading.start(), match.end(), _read(match, member.lastgroup))
            elif len(matches) == 1 and set(kinds) <= END_KINDS:
                item = _read(matches[0], kind)
                add(kind, heading.start(), item.end, item)
            else:
                warnings.append(ParseWarning("unmatched_date_headings", (heading.start(), start)))
                for member in group:
                    add(member.lastgroup, member.start(), member.end())
        index = after

    starts: dict[str, set[date]] = {}
    for item in found:
        if item.date and item.kind not in END_KINDS:
            starts.setdefault(item.kind, set()).add(item.date)
    dates = []
    for item in found:
        if item.duration_amount is not None:
            base = starts.get(item.duration_from or "", set())
            value = _add(next(iter(base)), item.duration_amount, item.duration_unit) if len(base) == 1 else None
            if value is None:
                warnings.append(ParseWarning("missing_base_date", item.span))
            else:
                origin = next(entry for entry in found if entry.kind == item.duration_from and entry.date)
                item = LabelDate(
                    item.kind, "calculated", value, origin.precision, origin.order_assumed, item.duration_amount,
                    item.duration_unit, item.duration_from, item.original_text, item.span,
                )
        dates.append(item)

    begins = [value for values in starts.values() for value in values]
    for item in dates:
        if item.kind in END_KINDS and item.date and begins and item.date < max(begins):
            warnings.append(ParseWarning("end_date_before_start_date", item.span))
    return LabelDateResult(tuple(dict.fromkeys(dates)), tuple(dict.fromkeys(warnings)))
