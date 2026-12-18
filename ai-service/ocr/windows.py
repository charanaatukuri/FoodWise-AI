"""Offline adapter for the verified UB-Mannheim Windows installation."""

import hashlib
import os
import struct
import subprocess
import tempfile
import threading
import time
from dataclasses import dataclass
from pathlib import Path

HEADER = struct.Struct(">4sBBHIIII")
MAX_PIXELS = 1_048_576
MAX_FRAME = HEADER.size + 3 * MAX_PIXELS
MAX_TEXT_BYTES = 128 * 1024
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


def as_ppm(frame: bytes) -> bytes:
    if not HEADER.size <= len(frame) <= MAX_FRAME:
        raise OcrFailure("invalid_raster")
    magic, version, channels, flags, w, h, stride, count = HEADER.unpack_from(frame)
    if ((magic, version, channels, flags) != (b"FWR1", 1, 3, 0)
            or not (1 <= w <= 2048 and 1 <= h <= 2048 and w * h <= MAX_PIXELS)
            or stride != w * 3 or count != stride * h or len(frame) != HEADER.size + count):
        raise OcrFailure("invalid_raster")
    return f"P6\n{w} {h}\n255\n".encode("ascii") + frame[HEADER.size:]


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


def invoke(exe: Path, directory: Path, languages: tuple[str, ...], ppm: bytes, *, sparse: bool = False, timeout: float = 15) -> str:
    # Use a clean working directory and only the Windows system DLL search path.
    system = os.environ["SystemRoot"]
    env = {"SystemRoot": system, "PATH": str(Path(system) / "System32"),
           "TEMP": str(directory), "TMP": str(directory)}
    command = [str(exe), "stdin", "stdout", "--tessdata-dir", str(directory),
               "-l", "+".join(languages), "--oem", "1", "--psm", "11" if sparse else "6"]
    output = []
    with subprocess.Popen(command, cwd=directory, env=env, stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        def send():
            try:
                with proc.stdin as pipe:
                    pipe.write(ppm)
            except BrokenPipeError:
                pass

        def receive():
            with proc.stdout as pipe:
                data = pipe.read(MAX_TEXT_BYTES + 1)
                output.append(data)
                if len(data) > MAX_TEXT_BYTES:
                    proc.kill()

        threads = [threading.Thread(target=send), threading.Thread(target=receive)]
        for thread in threads:
            thread.start()
        try:
            proc.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            raise OcrFailure("recognition_timeout") from None
        finally:
            if proc.poll() is None:
                proc.kill()
            proc.wait()
            for thread in threads:
                thread.join()
        if output and len(output[0]) > MAX_TEXT_BYTES:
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


def recognize(frame: bytes, languages: tuple[str, ...]) -> Result:
    try:
        if not 1 <= len(languages) <= 3 or any(x not in MODELS for x in languages) or len(set(languages)) != len(languages):
            raise OcrFailure("unsupported_language_selection")
        ppm = as_ppm(frame)
        exe, models = runtime_paths()
        with exe.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != EXE_SHA256:
                raise OcrFailure("runtime_integrity_failed")
        with tempfile.TemporaryDirectory(prefix="foodwise-ocr-") as tmp:
            directory = Path(tmp)
            stage_models(models, directory, languages)
            started = time.monotonic()
            text = invoke(exe, directory, languages, ppm)
            remaining = 15 - (time.monotonic() - started)
            # A blank block can contain disconnected text. Retry only a blank result,
            # so a second segmentation can never overwrite a printed word or number.
            if not text.strip() and remaining >= 1:
                text = invoke(exe, directory, languages, ppm, sparse=True, timeout=remaining)
        warnings = ("verify_transcription",) if text.strip() else ("no_text_recognized",)
        # Sparse output may be correct (e.g. a date-only panel). Keep all text editable.
        if text.strip() and sum(ch.isalpha() for ch in text) < 12:
            warnings += ("check_photo_quality",)
        return Result(text, languages, languages, warnings=warnings)
    except OcrFailure as exc:
        return Result("", languages, error=str(exc))
    except (OSError, KeyError):
        return Result("", languages, error="runtime_or_filesystem_unavailable")
