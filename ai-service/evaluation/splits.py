"""Reproducible product-grouped splits and frozen-manifest verification."""

import hashlib
import json
from collections import Counter
from pathlib import Path

from .dataset import Dataset, DatasetError, Record, VERSION

SEED = "foodwise-phase3a-v1"
WEIGHTS = {"development": 70, "validation": 15, "held_out": 15}


def _fingerprint(dataset: Dataset) -> str:
    encoded = json.dumps(
        [dataset.products, dataset.images, dataset.rights],
        ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False,
    )
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def create_split(dataset: Dataset, seed: str = SEED) -> Record:
    """Rank stable product IDs by seeded hash and allocate by largest remainder."""
    if not isinstance(seed, str) or not seed.strip():
        raise DatasetError("split seed must be nonempty text")
    ranked = sorted(
        dataset.products,
        key=lambda product: (hashlib.sha256(f"{seed}\0{product}".encode("utf-8")).digest(), product),
    )
    allocation = {split: divmod(len(ranked) * weight, 100) for split, weight in WEIGHTS.items()}
    counts = {split: whole for split, (whole, _) in allocation.items()}
    remaining = len(ranked) - sum(counts.values())
    for split in sorted(WEIGHTS, key=lambda name: -allocation[name][1])[:remaining]:
        counts[split] += 1

    products, start = {}, 0
    for split, count in counts.items():
        products.update(dict.fromkeys(ranked[start:start + count], split))
        start += count
    return {"schema_version": VERSION, "seed": seed, "dataset_sha256": _fingerprint(dataset), "products": products}


def verify_split(dataset: Dataset, frozen: Record) -> None:
    """Reject changed manifests or assignments instead of moving products."""
    if not isinstance(frozen, dict) or type(frozen.get("schema_version")) is not int or frozen["schema_version"] != VERSION:
        raise DatasetError("invalid split schema version")
    if frozen.get("dataset_sha256") != _fingerprint(dataset):
        raise DatasetError("dataset differs from the frozen split snapshot")
    if frozen != create_split(dataset, frozen.get("seed")):
        raise DatasetError("split assignments differ from the frozen seed or contain unrecognized fields")


def split_summary(dataset: Dataset, frozen: Record) -> Record:
    """Count products, images and image-level language coverage per split."""
    verify_split(dataset, frozen)
    assignments = frozen["products"]
    products = Counter(assignments.values())
    images: Counter[str] = Counter()
    coverage = {split: Counter() for split in WEIGHTS}
    for image in dataset.images.values():
        split = assignments[image["product_id"]]
        images[split] += 1
        coverage[split].update(image["languages"])
        if len(set(image["languages"]) - {"und"}) > 1 or len(set(image["scripts"]) - {"Zyyy"}) > 1:
            coverage[split]["mixed"] += 1
    return {
        split: {"products": products[split], "images": images[split], "language_images": dict(coverage[split])}
        for split in WEIGHTS
    }


def freeze_split(path: Path, dataset: Dataset, seed: str = SEED) -> Record:
    """Create a new split file, leaving any existing split untouched."""
    frozen = create_split(dataset, seed)
    payload = json.dumps(frozen, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    with path.open("x", encoding="utf-8") as stream:
        stream.write(payload)
    return frozen
