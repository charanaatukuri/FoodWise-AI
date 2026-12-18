"""Offline adapter for the verified UB-Mannheim Windows installation."""

import hashlib
import os
import struct
import subprocess
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .prepare import dark_text, enlarge, small_copy, trim, turn
from .quality import Reading, Word, count_known, judge, parse_tsv

HEADER = struct.Struct(">4sBBHIIII")
MAX_PIXELS = 1_048_576
MAX_FRAME = HEADER.size + 3 * MAX_PIXELS
MAX_TEXT_BYTES = 128 * 1024
# The table output repeats positions for every word, so it is larger than the text.
MAX_OUTPUT_BYTES = 1024 * 1024
# One limit for every pass over a photo. The gateway waits 30 seconds.
TIME_LIMIT = 15.0
# Kept back for the full reading while the direction is being chosen.
_READING_RESERVE = 6.0
# Print the right way up reads quickly. A direction slower than this is being read as noise.
_DIRECTION_LIMIT = 3.5
_DIRECTIONS = (0, 90, 180, 270)
# A direction needs this much evidence, and twice as much as the next one.
_ENOUGH_WORDS = 4.0
_CLEAR_LEAD = 2.0
# Telugu or Hindi must lead English by this much, or add this much real text at nearly the same confidence.
_SCRIPT_LEAD, _SCRIPT_CONFIDENCE = 10.0, 70.0
_MORE_TEXT, _CONFIDENCE_SLACK = 1.15, 5.0
EXE_SHA256 = "babb405f4366b480d02cd8ff2bac8d497170f6c1711ce6f3d5d8bf0fb7fa6ed9"
MODELS = {
    "eng": (4_113_088, "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2"),
    "tel": (3_315_170, "7d092812889dc8bb1f42d93b8d98f6985278009e31ced30ff434ee0e3b44983d"),
    "hin": (1_651_010, "cc76d09fa4fed1c7a4674046e25e63760d0c9bfdce390a52113462c34a556ee6"),
}


class OcrFailure(Exception):
    """A stable error code suitable for returning without private input."""


@dataclass(frozen=True)
class Result:
    text: str
    requested_languages: tuple[str, ...]
    recognition_models: tuple[str, ...] = ()
    error: str | None = None
    warnings: tuple[str, ...] = ()


def as_rgb(frame: bytes) -> np.ndarray:
    if not HEADER.size <= len(frame) <= MAX_FRAME:
        raise OcrFailure("invalid_raster")
    magic, version, channels, flags, w, h, stride, count = HEADER.unpack_from(frame)
    if ((magic, version, channels, flags) != (b"FWR1", 1, 3, 0)
            or not (1 <= w <= 2048 and 1 <= h <= 2048 and w * h <= MAX_PIXELS)
            or stride != w * 3 or count != stride * h or len(frame) != HEADER.size + count):
        raise OcrFailure("invalid_raster")
    return np.frombuffer(frame, np.uint8, offset=HEADER.size).reshape(h, w, 3)


def as_pgm(plane: np.ndarray) -> bytes:
    height, width = plane.shape
    return f"P5\n{width} {height}\n255\n".encode("ascii") + np.ascontiguousarray(plane).tobytes()


def stage_models(source: Path, target: Path, languages: tuple[str, ...]) -> None:
    for lang in languages:
        size, digest = MODELS[lang]
        name = lang + ".traineddata"
        try:
            with (source / name).open("rb") as stream:
                data = stream.read(size + 1)
        except FileNotFoundError:
            raise OcrFailure("model_missing") from None
        if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
            raise OcrFailure("model_integrity_failed")
        (target / name).write_bytes(data)


def invoke(exe: Path, directory: Path, languages: tuple[str, ...], image: bytes, *, sparse: bool = False,
           timeout: float = TIME_LIMIT, threads: int | None = None) -> str:
    """Run the reader once. The result is its tab-separated table of words."""
    # Use a clean working directory and only the Windows system DLL search path.
    system = os.environ["SystemRoot"]
    env = {"SystemRoot": system, "PATH": str(Path(system) / "System32"),
           "TEMP": str(directory), "TMP": str(directory)}
    if threads:
        env["OMP_THREAD_LIMIT"] = str(threads)
    command = [str(exe), "stdin", "stdout", "--tessdata-dir", str(directory),
               "-l", "+".join(languages), "--oem", "1", "--psm", "11" if sparse else "6", "-c", "tessedit_create_tsv=1"]
    output = []
    with subprocess.Popen(command, cwd=directory, env=env, stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        def send():
            try:
                with proc.stdin as pipe:
                    pipe.write(image)
            except BrokenPipeError:
                pass

        def receive():
            with proc.stdout as pipe:
                data = pipe.read(MAX_OUTPUT_BYTES + 1)
                output.append(data)
                if len(data) > MAX_OUTPUT_BYTES:
                    proc.kill()

        workers = [threading.Thread(target=send), threading.Thread(target=receive)]
        for thread in workers:
            thread.start()
        try:
            proc.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            raise OcrFailure("recognition_timeout") from None
        finally:
            if proc.poll() is None:
                proc.kill()
            proc.wait()
            for thread in workers:
                thread.join()
        if output and len(output[0]) > MAX_OUTPUT_BYTES:
            raise OcrFailure("output_limit")
        if proc.returncode or not output:
            raise OcrFailure("recognition_failed")
    try:
        return output[0].decode("utf-8")
    except UnicodeDecodeError:
        raise OcrFailure("invalid_output_encoding") from None


def runtime_paths() -> tuple[Path, Path]:
    if os.name != "nt":
        raise OcrFailure("windows_required")
    exe = Path(os.environ.get("FOODWISE_TESSERACT_EXE")
               or Path(os.environ["ProgramFiles"]) / "Tesseract-OCR" / "tesseract.exe")
    models = Path(os.environ.get("FOODWISE_TESSDATA_DIR")
                  or Path(os.environ["LOCALAPPDATA"]) / "FoodWiseTools" / "ocr-tessdata")
    if not all(p.is_absolute() and not p.drive.startswith("\\\\") for p in (exe, models)):
        raise OcrFailure("invalid_runtime_path")
    if not exe.is_file():
        raise OcrFailure("runtime_missing")
    return exe, models


def runtime_available() -> bool:
    try:
        _, models = runtime_paths()
        return all((models / (lang + '.traineddata')).stat().st_size == size for lang, (size, _) in MODELS.items())
    except (OcrFailure, OSError, KeyError):
        return False


class _Reader:
    """Every pass over one photo, under one time limit."""

    def __init__(self, exe: Path, directory: Path) -> None:
        self.exe, self.directory = exe, directory
        self.deadline = time.monotonic() + TIME_LIMIT

    @property
    def remaining(self) -> float:
        return self.deadline - time.monotonic()

    def words(self, plane: np.ndarray, languages: tuple[str, ...], timeout: float, **options) -> tuple[Word, ...]:
        if timeout <= 0:
            raise OcrFailure("recognition_timeout")
        return parse_tsv(invoke(self.exe, self.directory, languages, as_pgm(plane), timeout=timeout, **options))

    def extra(self, plane: np.ndarray, languages: tuple[str, ...], **options) -> Reading | None:
        """An optional pass. Running out of time here keeps the result already found."""
        if self.remaining < 1:
            return None
        try:
            return judge(self.words(plane, languages, self.remaining, **options))
        except OcrFailure as exc:
            if str(exc) != "recognition_timeout":
                raise
            return None

    def directions(self, plane: np.ndarray, languages: tuple[str, ...]) -> list[tuple[float, tuple[Word, ...]]] | None:
        """Read the photo in all four directions at once."""
        limit = min(_DIRECTION_LIMIT, self.remaining - _READING_RESERVE)
        if limit < 1:
            return None
        with ThreadPoolExecutor(len(_DIRECTIONS)) as pool:
            jobs = [pool.submit(self.words, turn(plane, degrees), languages, limit, threads=1) for degrees in _DIRECTIONS]
        found = []
        for job in jobs:
            try:
                found.append(job.result())
            except OcrFailure as exc:
                if str(exc) != "recognition_timeout":
                    raise
                found.append(())
        return [(count_known(words), words) for words in found]


def clear_direction(scores: list[float]) -> int | None:
    """Degrees to turn clockwise, or None without a clear answer. A photo that already reads well stays as sent."""
    best = max(range(len(scores)), key=lambda index: scores[index])
    if scores[0] >= _ENOUGH_WORDS and scores[0] * _CLEAR_LEAD > scores[best]:
        return 0
    others = [score for index, score in enumerate(scores) if index != best]
    if scores[best] < _ENOUGH_WORDS or scores[best] < _CLEAR_LEAD * max(others):
        return None
    return _DIRECTIONS[best]


def find_direction(reader: _Reader, plane: np.ndarray, languages: tuple[str, ...]) -> tuple[int, float | None, Reading | None, tuple[str, ...]]:
    """The turn that makes the print readable, the usual height of its words in the full photo, and what was read."""
    english = tuple(lang for lang in languages if lang == "eng")
    others = tuple(lang for lang in languages if lang != "eng")
    small = small_copy(plane)
    copies = [small] if small.shape == plane.shape else [small, plane]
    for copy in copies:
        for group in filter(None, (english, others)):
            found = reader.directions(copy, group)
            if found is None:
                return 0, None, None, ()
            degrees = clear_direction([score for score, _ in found])
            if degrees is not None:
                words = found[_DIRECTIONS.index(degrees)][1]
                heights = [word.height for word in words if word.confidence >= 50]
                scale = max(plane.shape) / max(copy.shape)
                return degrees, float(np.median(heights)) * scale if heights else None, judge(words), group
    return 0, None, None, ()


def better_script(english: Reading, mixed: Reading | None) -> bool:
    """Whether a reading with Telugu or Hindi text should replace the English one.

    It must be sure of those words. It must also be clearly more certain overall, or hold
    clearly more real text, as on a packet with an English and a Hindi list.
    """
    if mixed is None or not mixed.readable or (mixed.script_confidence or 0) < _SCRIPT_CONFIDENCE:
        return False
    return (not english.real_letters or mixed.confidence >= english.confidence + _SCRIPT_LEAD
            or (mixed.real_letters >= english.real_letters * _MORE_TEXT
                and mixed.confidence >= english.confidence - _CONFIDENCE_SLACK))


def read_label(reader: _Reader, plane: np.ndarray, languages: tuple[str, ...]) -> tuple[Reading, tuple[str, ...]]:
    """English first when it is allowed. Returns the reading and the languages that produced it."""
    first = ("eng",) if "eng" in languages else languages
    reading, used = judge(reader.words(plane, first, reader.remaining)), first
    if first != languages:
        # English can skip a Hindi or Telugu list without a trace, so the two readings are always compared.
        mixed = reader.extra(plane, languages)
        if better_script(reading, mixed):
            reading, used = mixed, languages
    if not reading.readable:
        # Print scattered over a packet is not one block of text.
        for group in dict.fromkeys((first, languages)):
            sparse = reader.extra(plane, group, sparse=True)
            if sparse and sparse.readable and (group == first or better_script(reading, sparse)):
                return sparse, group
    return reading, used


def recognize(frame: bytes, languages: tuple[str, ...]) -> Result:
    try:
        if not 1 <= len(languages) <= 3 or any(x not in MODELS for x in languages) or len(set(languages)) != len(languages):
            raise OcrFailure("unsupported_language_selection")
        rgb = as_rgb(frame)
        exe, models = runtime_paths()
        with exe.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != EXE_SHA256:
                raise OcrFailure("runtime_integrity_failed")
        with tempfile.TemporaryDirectory(prefix="foodwise-ocr-") as tmp:
            directory = Path(tmp)
            stage_models(models, directory, languages)
            reader = _Reader(exe, directory)
            plane = trim(dark_text(rgb))
            degrees, text_height, preview, preview_languages = find_direction(reader, plane, languages)
            try:
                reading, used = read_label(reader, enlarge(turn(plane, degrees), text_height), languages)
            except OcrFailure as exc:
                if str(exc) != "recognition_timeout" or not (preview and preview.readable):
                    raise
                reading, used = preview, preview_languages
            if not reading.readable and preview and preview.readable:
                # A smaller copy can hide grain that spoils the full photo.
                reading, used = preview, preview_languages
        if not reading.words:
            return Result("", languages, used, warnings=("no_text_recognized",))
        if not reading.readable:
            # Junk in the text box is worse than asking for another photo.
            return Result("", languages, used, warnings=("unreadable",))
        text = reading.text
        if len(text.encode("utf-8")) > MAX_TEXT_BYTES:
            raise OcrFailure("output_limit")
        warnings = ("verify_transcription",)
        # Sparse output may be correct (e.g. a date-only panel). Keep all text editable.
        if sum(ch.isalpha() for ch in text) < 12:
            warnings += ("check_photo_quality",)
        return Result(text, languages, used, warnings=warnings)
    except OcrFailure as exc:
        return Result("", languages, error=str(exc))
    except (OSError, KeyError):
        return Result("", languages, error="runtime_or_filesystem_unavailable")
