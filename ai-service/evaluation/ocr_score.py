"""Score one human-reviewed UTF-8 reference and OCR prediction without echoing label text."""

import argparse
import json
import unicodedata
from pathlib import Path
from typing import Sequence


def _distance(left: Sequence[str], right: Sequence[str]) -> int:
    previous = list(range(len(right) + 1))
    for row, expected in enumerate(left, 1):
        current = [row]
        for column, actual in enumerate(right, 1):
            current.append(min(current[-1] + 1, previous[column] + 1,
                               previous[column - 1] + (expected != actual)))
        previous = current
    return previous[-1]


def score(reference: str, prediction: str) -> dict[str, int]:
    def normalize(text: str) -> str:
        return unicodedata.normalize("NFC", text.replace("\r\n", "\n").replace("\r", "\n"))

    reference, prediction = normalize(reference), normalize(prediction)
    if not reference.split():
        raise ValueError("A nonblank reference transcription is required.")
    if max(len(reference), len(prediction)) > 16000 or len(reference) * len(prediction) > 8000000:
        raise ValueError("Use a smaller reviewed label region for bounded comparison.")
    words = reference.split()
    return {"character_errors": _distance(reference, prediction), "reference_characters": len(reference),
            "word_errors": _distance(words, prediction.split()), "reference_words": len(words)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("prediction", type=Path)
    args = parser.parse_args()
    texts = []
    for path in (args.reference, args.prediction):
        with path.open("rb") as stream:
            data = stream.read(64001)
        if len(data) > 64000:
            parser.error("Input exceeds the comparison limit.")
        texts.append(data.decode("utf-8-sig"))
    print(json.dumps(score(*texts)))
