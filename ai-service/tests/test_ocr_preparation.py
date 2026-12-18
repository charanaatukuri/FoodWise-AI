"""Colour channel, direction, language and junk decisions for label photos.

yellow_on_red_label.npz is a label drawn for this test: yellow print on red, upright, with invented text.
"""

from pathlib import Path

import numpy as np
import pytest

from ocr import windows as ocr
from ocr.prepare import (
    MAX_PIXELS, MAX_SIDE, choose_channel, dark_text, enlarge, resize, small_copy, text_is_lighter, trim, turn,
)
from ocr.quality import Word, count_known, is_real, judge, parse_tsv
from test_windows_ocr import table

YELLOW, RED = (245, 197, 24), (200, 24, 30)
LABEL = Path(__file__).parent / "fixtures" / "yellow_on_red_label.npz"


def label():
    return np.load(LABEL)["rgb"]


def strokes(text, background, shape=(200, 300)):
    """Thin bars in the proportions of print."""
    image = np.empty((*shape, 3), np.uint8)
    image[:] = background
    for top in range(20, shape[0] - 30, 30):
        for left in range(20, shape[1] - 20, 9):
            image[top:top + 14, left:left + 3] = text
    return image


def words(text, confidence=95):
    return parse_tsv(table(*text.split("\n"), confidence=confidence))


def frame(image):
    height, width, _ = image.shape
    return ocr.HEADER.pack(b"FWR1", 1, 3, 0, width, height, width * 3, image.size) + np.ascontiguousarray(image).tobytes()


@pytest.mark.parametrize("text,background,channel,lighter", [
    (YELLOW, RED, "green", True), (RED, YELLOW, "green", False), ((0, 0, 0), (255, 255, 255), "grey", False),
    ((255, 255, 255), (20, 20, 20), "grey", True), ((255, 255, 0), (255, 255, 255), "blue", False),
    ((200, 60, 60), (60, 60, 60), "red", True),
])
def test_channel_choice(text, background, channel, lighter):
    image = strokes(text, background)
    name, plane = choose_channel(image)
    assert (name, text_is_lighter(plane)) == (channel, lighter)
    ready = dark_text(image)
    assert ready[25, 21] < 30 and ready[5, 5] > 220


def test_the_yellow_on_red_label_becomes_dark_print_on_light():
    for degrees in (0, 90, 180, 270):
        image = np.rot90(label(), degrees // 90)
        assert choose_channel(image)[0] == "green"
        assert np.median(dark_text(image)) > 220


def test_plain_and_tiny_photos_do_not_fail():
    for image in (np.full((1, 1, 3), 9, np.uint8), np.full((90, 50, 3), 120, np.uint8), strokes(YELLOW, RED, (60, 33))):
        assert trim(dark_text(image)).size


def test_uneven_light_is_levelled():
    image = strokes((10, 10, 10), (250, 250, 250)).astype(float) * np.linspace(0.4, 1, 300)[None, :, None]
    ready = dark_text(image.astype(np.uint8))
    assert ready[5, 5] > 190 and ready[5, -5] > 190


def test_turn_trim_and_sizes():
    corner = np.array([[1, 0], [0, 0]], np.uint8)
    assert turn(corner, 90).tolist() == [[0, 1], [0, 0]]
    page = np.full((600, 800), 255, np.uint8)
    page[300:312, 400:560:6] = 0
    cut = trim(page)
    assert cut.shape < page.shape and (cut == 0).sum() == (page == 0).sum()
    edge = page.copy()
    edge[-6:, 400:560:6] = 0
    assert (trim(edge) == 0).sum() == (edge == 0).sum()
    assert max(small_copy(page).shape) == 640
    assert resize(page, 37, 51).shape == (37, 51)


@pytest.mark.parametrize("shape,height,bigger", [((300, 400), 10, True), ((300, 400), 30, False), ((300, 400), None, False),
                                                 ((1024, 1024), 8, False), ((100, 1900), 8, False)])
def test_small_print_is_enlarged_within_the_limits(shape, height, bigger):
    result = enlarge(np.zeros(shape, np.uint8), height)
    assert (result.shape[0] > shape[0]) == bigger
    assert result.size <= MAX_PIXELS and max(result.shape) <= MAX_SIDE


@pytest.mark.parametrize("scores,expected", [
    ([0, 0, 0, 20], 270), ([0, 20, 2, 1], 90), ([1, 0, 12, 2], 180), ([20, 0, 0, 0], 0),
    ([8, 12, 0, 0], 0), ([1, 9, 8, 0], None), ([0, 3, 0, 0], None), ([0, 0, 0, 0], None),
])
def test_direction_choice(scores, expected):
    assert ocr.clear_direction(scores) == expected


@pytest.mark.parametrize("text,confidence,expected", [
    ("sugar,", 45, True), ("INGREDIENTS:", 60, True), ("Frooty", 85, True), ("Frooty", 60, False), ("INS", 95, True),
    ("xqzt", 95, False), ("ee", 50, False), ("చక్కెర", 60, True), ("సరికొత్త", 80, True), ("ర్ల", 40, False),
    ("ह5५8&55", 90, False), ("42", 95, False),
])
def test_real_words(text, confidence, expected):
    assert is_real(Word(text, confidence, 30, (1, 1, 1, 1))) is expected


def test_junk_is_told_apart_from_print():
    junk = judge(words("Se = iso ర్ల ఇం ह5५8&55 ४5०55 ee oe\nౠ qk wn aS", 35))
    assert junk.words and not junk.readable
    assert count_known(junk.words) == 0
    assert judge(words("Ingredients: sugar, salt, qx", 80)).readable
    assert judge(words("09/04/2027")).readable and not judge(words("| = 3", 40)).readable


def test_a_very_short_result_must_be_certain():
    assert not judge(words("eat", 62)).readable
    assert judge(words("EXP 09/04/2027", 90)).readable


def test_text_keeps_its_lines():
    assert judge(words("Sugar, salt\nEnergy 58 kcal")).text == "Sugar, salt\nEnergy 58 kcal"


ENGLISH = judge(words("Ingredients: sugar salt milk", 85))


@pytest.mark.parametrize("english,mixed,expected", [
    # Junk in another script, though English is poor too.
    (judge(words("ee qx sugar", 40)), judge(words("ర్ల ఇం హే సా", 55)), False),
    # A Telugu label that English cannot read.
    (judge(words("ee qx oS", 30)), judge(words("పదార్థాలు: చక్కెర ఉప్పు", 88)), True),
    # English and Hindi lists on one packet. English alone misses the second list.
    (ENGLISH, judge(words("Ingredients: sugar salt milk\nसामग्री: चीनी नमक दूध", 84)), True),
    # A few stray letters add nothing.
    (ENGLISH, judge(words("Ingredients: sugar salt milk ర్ల", 85)), False),
    (ENGLISH, None, False),
])
def test_another_script_must_be_clearly_better(english, mixed, expected):
    assert ocr.better_script(english, mixed) is expected


class _Clock:
    now = 0.0

    def monotonic(self):
        return self.now


def test_optional_passes_stop_at_the_time_limit(monkeypatch, tmp_path):
    clock, calls = _Clock(), []
    monkeypatch.setattr(ocr, "time", clock)

    def slow(exe, directory, languages, image, *, timeout, threads=None, sparse=False):
        calls.append(timeout)
        if not threads:
            clock.now += min(timeout, 9)
        return table("Ingredients: sugar salt")

    monkeypatch.setattr(ocr, "invoke", slow)
    reader = ocr._Reader(tmp_path, tmp_path)
    reading, used = ocr.read_label(reader, np.zeros((9, 9), np.uint8), ("eng", "hin", "tel"))
    assert reading.readable and used == ("eng",) and clock.now <= ocr.TIME_LIMIT
    assert calls == [15.0, 6.0]
    assert reader.extra(np.zeros((9, 9), np.uint8), ("eng",)) is None
    assert reader.directions(np.zeros((9, 9), np.uint8), ("eng",)) is None


def test_a_direction_that_is_too_slow_counts_as_unreadable(monkeypatch, tmp_path):
    def invoke(exe, directory, languages, image, *, timeout, threads=None, sparse=False):
        if image.startswith(b"P5\n9 5"):
            raise ocr.OcrFailure("recognition_timeout")
        return table("Ingredients: sugar salt milk")

    monkeypatch.setattr(ocr, "invoke", invoke)
    found = ocr._Reader(tmp_path, tmp_path).directions(np.zeros((5, 9), np.uint8), ("eng",))
    assert [score > 0 for score, _ in found] == [False, True, False, True]


needs_reader = pytest.mark.skipif(not ocr.runtime_available(), reason="The text reader is not installed")


@needs_reader
@pytest.mark.parametrize("quarter_turns", [0, 1, 2, 3])
def test_sideways_yellow_on_red_label_is_read(quarter_turns):
    result = ocr.recognize(frame(np.rot90(label(), quarter_turns)), ("eng", "hin", "tel"))
    assert result.error is None and result.recognition_models == ("eng",)
    for printed in ("INGREDIENTS:", "mango pulp", "INS 330", "Carbohydrate 14.2 g", "Store in a cool and dry place"):
        assert printed in " ".join(result.text.split())


@needs_reader
@pytest.mark.parametrize("seed", [1, 2, 3])
def test_a_photo_without_print_gives_no_text(seed):
    blotches = np.random.default_rng(seed).integers(0, 255, (60, 80, 3), dtype=np.uint8)
    result = ocr.recognize(frame(np.kron(blotches, np.ones((8, 8, 1), np.uint8))), ("eng", "hin", "tel"))
    assert result.text == "" and result.error is None
    assert result.warnings[0] in {"unreadable", "no_text_recognized"}
