"""Check printed retail barcodes before any lookup."""

import re

_CODE = re.compile(r"[0-9]{8}|[0-9]{12,13}")


def normalize_barcode(text: str) -> str | None:
    """Return an EAN-8 or EAN-13, or None when the length or check digit is wrong. UPC-A is an EAN-13 starting with 0."""
    if not _CODE.fullmatch(text):
        return None
    code = text if len(text) == 8 else text.zfill(13)
    total = sum(int(digit) * (3 if place % 2 else 1) for place, digit in enumerate(reversed(code)))
    return code if total % 10 == 0 else None
