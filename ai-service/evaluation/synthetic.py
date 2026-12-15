"""Small deterministic arrays and a numerical comparison harness."""

from collections.abc import Mapping
from dataclasses import asdict
from time import perf_counter_ns
from typing import Any

import numpy as np

from preprocessing import adaptive_threshold, contrast_stretch, make_preview, measure_quality, smooth, to_grayscale
from preprocessing.validation import MAX_PREVIEW_DIMENSION, ImageArray


def synthetic_arrays() -> dict[str, ImageArray]:
    """Return benign geometric fixtures with no product or OCR ground truth."""
    edge = np.zeros((32, 64), dtype=np.uint8)
    edge[:, 32:] = 224
    stripes = np.full((32, 64), 220, dtype=np.uint8)
    stripes[6:8, 6:55] = 32
    stripes[12:14, 6:50] = 32
    stripes[18:23, 38:55] = 64
    rgb_label = np.repeat(stripes[:, :, None], 3, axis=2)
    rgb_label[:, :4] = (180, 60, 40)
    return {
        "sharp_edge": edge,
        "smoothed_edge": smooth(edge),
        "low_contrast": (100 + edge // 16).astype(np.uint8),
        "bright_exposure": (240 + edge // 16).astype(np.uint8),
        "dark_exposure": edge // 16,
        "gradient": np.tile(np.arange(0, 256, 4, dtype=np.uint8), (32, 1)),
        "narrow": edge[:1].copy(),
        "geometric_label_rgb": rgb_label,
    }


def compare_preprocessing(
    samples: Mapping[str, ImageArray], max_dimension: int = MAX_PREVIEW_DIMENSION,
) -> list[dict[str, Any]]:
    """Compare independent variants and return raw metrics, not OCR scores."""
    results = []
    variants = (
        ("baseline", None),
        ("grayscale", to_grayscale),
        ("smoothing", smooth),
        ("contrast_stretch", contrast_stretch),
        ("adaptive_threshold", adaptive_threshold),
    )
    for sample_id, source in samples.items():
        start = perf_counter_ns()
        preview = make_preview(source, max_dimension)
        preview_ms = (perf_counter_ns() - start) / 1e6
        height, width = preview.shape[:2]
        for name, transform in variants:
            start = perf_counter_ns()
            transformed = preview if transform is None else transform(preview)
            metrics = asdict(measure_quality(transformed, max_dimension))
            metrics.pop("histogram")
            results.append({
                "sample_id": sample_id,
                "variant": name,
                "preview_ms": preview_ms,
                "variant_ms": (perf_counter_ns() - start) / 1e6,
                # Conservative working-buffer estimate, not measured process RSS.
                "estimated_intermediate_bytes": 48 * height * width + 128 * (height + width) + 65536,
                **metrics,
            })
    return results
