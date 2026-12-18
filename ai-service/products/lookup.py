"""Find a product: first in memory, then in the saved demo file, then on Open Food Facts."""

import asyncio
import json
from collections import OrderedDict
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import httpx

from .label import Product, to_product

BASE_URL = "https://world.openfoodfacts.org/api/v2/product/"
USER_AGENT = "FoodWise-AI hackathon"
FIELDS = (
    "code", "product_name", "product_name_en", "brands", "quantity", "product_quantity", "product_quantity_unit",
    "ingredients_text", "ingredients_text_en", "allergens_tags", "traces_tags", "nutriments",
)
OFFLINE_PATH = Path(__file__).with_name("offline_products.json")
_TIMEOUT = 5
_MAX_BYTES = 1024 * 1024
_MAX_CACHED = 200


class ProductNotFound(Exception):
    """Open Food Facts answered that it has no such product."""


class LookupUnavailable(Exception):
    """There was no usable answer, for example without internet."""


@dataclass(frozen=True)
class FoundProduct:
    product: Product
    # The date of a saved copy, or None for a live answer.
    saved_on: str | None


async def fetch_record(code: str, transport: httpx.AsyncBaseTransport | None = None) -> dict:
    """One live record. The five seconds cover the whole request, not each read."""
    try:
        async with asyncio.timeout(_TIMEOUT), httpx.AsyncClient(
            transport=transport, timeout=_TIMEOUT, headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
        ) as client, client.stream("GET", f"{BASE_URL}{code}.json", params={"fields": ",".join(FIELDS)}) as response:
            if response.status_code not in (200, 404):
                raise LookupUnavailable
            body = bytearray()
            async for chunk in response.aiter_bytes():
                body.extend(chunk)
                if len(body) > _MAX_BYTES:
                    raise LookupUnavailable
        answer = json.loads(body.decode("utf-8"))
    except (httpx.HTTPError, TimeoutError, ValueError, RecursionError):
        raise LookupUnavailable from None
    if not isinstance(answer, dict):
        raise LookupUnavailable
    if answer.get("status") == 0:
        raise ProductNotFound
    record = answer.get("product")
    # A web page or proxy can also answer 404, and that says nothing about the product.
    if response.status_code != 200 or not isinstance(record, dict):
        raise LookupUnavailable
    if str(record.get("code", code)).zfill(13) != code.zfill(13):
        raise LookupUnavailable
    return record


def load_offline(path: Path = OFFLINE_PATH) -> tuple[str | None, Mapping[str, dict]]:
    """The saved records. A missing or damaged file only means that every lookup is live."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return str(data["saved_on"]), {str(record["code"]): record for record in data["products"]}
    except (OSError, ValueError, KeyError, TypeError):
        return None, {}


class ProductLookup:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None, offline_path: Path = OFFLINE_PATH) -> None:
        self._transport = transport
        self._saved_on, self._offline = load_offline(offline_path)
        self._cache: OrderedDict[str, FoundProduct] = OrderedDict()

    async def find(self, code: str) -> FoundProduct:
        """Expects a code from normalize_barcode. Failed lookups are not remembered, so a retry asks again."""
        if code in self._cache:
            self._cache.move_to_end(code)
            return self._cache[code]
        if code in self._offline:
            found = FoundProduct(to_product(code, self._offline[code]), self._saved_on)
        else:
            found = FoundProduct(to_product(code, await fetch_record(code, self._transport)), None)
        self._cache[code] = found
        if len(self._cache) > _MAX_CACHED:
            self._cache.popitem(last=False)
        return found
