from datetime import date

import pytest

from label_dates import parse_label_dates


def only(text):
    dates = parse_label_dates(text).dates
    assert len(dates) == 1, dates
    return dates[0]


@pytest.mark.parametrize(("text", "kind", "expected", "precision"), [
    ("EXP: 25/04/2027", "expiry", date(2027, 4, 25), "day"),
    ("Expiry Date 25-04-27", "expiry", date(2027, 4, 25), "day"),
    ("EXP.DT.25.04.2027", "expiry", date(2027, 4, 25), "day"),
    ("USE BY 25 APR 2027", "use_by", date(2027, 4, 25), "day"),
    ("Use before: 25APR27", "use_by", date(2027, 4, 25), "day"),
    ("Best Before\n25/04/2027", "best_before", date(2027, 4, 25), "day"),
    ("Best before April 25, 2027", "best_before", date(2027, 4, 25), "day"),
    ("EXP 2027-04-25", "expiry", date(2027, 4, 25), "day"),
    ("EXP 04/25/2027", "expiry", date(2027, 4, 25), "day"),
    ("EXP: 04/2027", "expiry", date(2027, 4, 30), "month"),
    ("EXP FEB 2028", "expiry", date(2028, 2, 29), "month"),
    ("MFG: 10/2026", "manufactured", date(2026, 10, 1), "month"),
    ("Mfd. on 10/10/2026", "manufactured", date(2026, 10, 10), "day"),
    ("PKD 15/10/26", "packed", date(2026, 10, 15), "day"),
    ("గడువు తేదీ: ౨౫/౦౪/౨౦౨౭", "expiry", date(2027, 4, 25), "day"),
    ("समाप्ति तिथि: २५/०४/२०२७", "expiry", date(2027, 4, 25), "day"),
])
def test_reads_common_printed_forms(text, kind, expected, precision):
    item = only(text)
    assert (item.kind, item.status, item.date, item.precision) == (kind, "read", expected, precision)
    assert text[slice(*item.span)].strip() == item.original_text


def test_day_first_is_assumed_and_flagged_only_when_unclear():
    unclear = only("EXP 09/04/2027")
    assert unclear.date == date(2027, 4, 9)
    assert unclear.order_assumed
    assert not only("EXP 25/04/2027").order_assumed
    assert not only("EXP 04/04/2027").order_assumed


@pytest.mark.parametrize(("phrase", "expected"), [
    ("Best before 6 months from manufacture", date(2027, 2, 28)),
    ("BEST BEFORE SIX MONTHS FROM THE DATE OF MANUFACTURE", date(2027, 2, 28)),
    ("Best before 90 days from mfg", date(2026, 11, 29)),
    ("Best before: 1 year from MFD", date(2027, 8, 31)),
])
def test_calculates_a_duration_from_the_printed_start_date(phrase, expected):
    for text in (f"{phrase}\nMFG: 31/08/2026", f"MFG: 31/08/2026\n{phrase}"):
        result = parse_label_dates(text)
        item = next(entry for entry in result.dates if entry.kind == "best_before")
        assert (item.status, item.date, item.duration_from) == ("calculated", expected, "manufactured")
        assert len(result.dates) == 2
        assert not result.warnings


@pytest.mark.parametrize("text", [
    "Best before 6 months from manufacture",
    "Best before 6 months from packaging\nMFG: 31/08/2026",
    "Best before 6 months",
    "Best before 6 months from manufacture\nMFG 01/08/2026\nMFG 02/08/2026",
])
def test_duration_without_one_matching_start_date_is_not_guessed(text):
    result = parse_label_dates(text)
    item = next(entry for entry in result.dates if entry.kind == "best_before")
    assert (item.status, item.date, item.duration_amount) == ("unreadable", None, 6)
    assert "missing_base_date" in {warning.code for warning in result.warnings}


def test_manufacture_date_is_never_reported_as_an_end_date():
    result = parse_label_dates("MFG: 10/10/2026 EXP: 25/04/2027")
    assert [(item.kind, item.date) for item in result.dates] == [
        ("manufactured", date(2026, 10, 10)), ("expiry", date(2027, 4, 25)),
    ]


def test_paired_headings_use_printed_order_or_stay_unread():
    paired = parse_label_dates("MFG / EXP: 10/10/26 25/04/27").dates
    assert [(item.kind, item.date) for item in paired] == [
        ("manufactured", date(2026, 10, 10)), ("expiry", date(2027, 4, 25)),
    ]
    uneven = parse_label_dates("MFG / EXP: 25/04/27")
    assert all(item.date is None for item in uneven.dates)
    assert uneven.warnings[0].code == "unmatched_date_headings"


@pytest.mark.parametrize("text", ["EXP 31/02/2027", "EXP 99/99/2027", "Best before: see top of pack", "EXP 25/O4/2027"])
def test_impossible_or_missing_dates_are_unreadable(text):
    item = only(text)
    assert (item.status, item.date) == ("unreadable", None)


@pytest.mark.parametrize("text", [
    "", "Net weight 150 g", "Batch 10/10/2026", "Manufactured by ABC Foods, 12/3 Main Road",
    "Packed in India", "Mfg. Lic. No. 10/2026", "Export quality", "Use within 3 days of opening",
])
def test_unlabelled_dates_and_other_text_are_ignored(text):
    assert parse_label_dates(text).dates == ()


def test_warns_when_end_date_precedes_manufacture():
    result = parse_label_dates("MFG 10/10/2026\nEXP 25/04/2026")
    assert [warning.code for warning in result.warnings] == ["end_date_before_start_date"]


def test_long_input_is_bounded():
    assert parse_label_dates("E" * 16_385).warnings[0].code == "input_too_long"
    assert parse_label_dates("EXP " * 4_000).warnings
