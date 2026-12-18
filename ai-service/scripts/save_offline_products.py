"""Save products for demos without internet. This replaces the whole file.

Run from ai-service:  python scripts/save_offline_products.py 8901764092206 8901719134852
"""

import asyncio
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from products import normalize_barcode  # noqa: E402
from products.label import _NUTRIENTS  # noqa: E402
from products.lookup import FIELDS, OFFLINE_PATH, fetch_record  # noqa: E402


async def main(codes: list[str]) -> None:
    records = []
    for text in codes:
        code = normalize_barcode(text)
        if code is None:
            raise SystemExit(f"Not a valid barcode: {text}")
        record = await fetch_record(code)
        record = {key: record[key] for key in FIELDS if key in record} | {"code": code}
        wanted = {f"{key}_{part}" for key, _, _ in _NUTRIENTS for part in ("100g", "modifier")}
        record["nutriments"] = {key: value for key, value in record.get("nutriments", {}).items() if key in wanted}
        records.append(record)
        print(code, record.get("product_name"))
        await asyncio.sleep(1)
    OFFLINE_PATH.write_text(json.dumps({
        "attribution": "Open Food Facts contributors, https://world.openfoodfacts.org",
        "license": "Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/",
        "note": "Unedited values from Open Food Facts. They can be wrong, so check them against the pack.",
        "saved_on": date.today().isoformat(), "products": records,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    asyncio.run(main(sys.argv[1:]))
