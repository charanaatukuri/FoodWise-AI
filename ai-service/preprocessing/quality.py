"""Raw numerical quality metrics without a readability classification."""

from dataclasses import dataclass

import numpy as np

from .transforms import make_preview, to_grayscale
from .validation import MAX_PREVIEW_DIMENSION, ImageArray


@dataclass(frozen=True)
class ImageQuality:
    """Measurements in preview pixels and 8-bit grayscale intensity units."""

    height: int
    width: int
    mean_brightness: float
    brightness_stddev: float
    percentile_contrast: float
    histogram: tuple[int, ...]
    dark_fraction: float
    bright_fraction: float
    laplacian_variance: float


def _laplacian_variance(gray: ImageArray) -> float:
    if min(gray.shape) < 3:
        return 0.0
    # Four neighbors minus four times the center. Ignore the outer border.
    laplacian = -4 * gray[1:-1, 1:-1].astype(np.int16)
    laplacian += gray[:-2, 1:-1]
    laplacian += gray[2:, 1:-1]
    laplacian += gray[1:-1, :-2]
    laplacian += gray[1:-1, 2:]
    return float(laplacian.var())


def measure_quality(image: ImageArray, max_dimension: int = MAX_PREVIEW_DIMENSION) -> ImageQuality:
    """Measure P95–P5 contrast and brightness on a capped grayscale preview.

    Dark and bright pixels have intensities ≤15 and ≥240, respectively.
    Laplacian variance is zero when there is no 3×3 interior to measure.
    These cutoffs describe intensity counts, not label quality or OCR readiness.
    """
    gray = to_grayscale(make_preview(image, max_dimension))
    histogram = np.bincount(gray.ravel(), minlength=256)
    low, high = np.percentile(gray, [5, 95])
    height, width = gray.shape
    return ImageQuality(
        height=height,
        width=width,
        mean_brightness=float(gray.mean()),
        brightness_stddev=float(gray.std()),
        percentile_contrast=float(high - low),
        histogram=tuple(int(count) for count in histogram),
        dark_fraction=float(histogram[:16].sum() / gray.size),
        bright_fraction=float(histogram[240:].sum() / gray.size),
        laplacian_variance=_laplacian_variance(gray),
    )
