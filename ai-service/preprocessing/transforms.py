"""Optional transforms on bounded, decoded NumPy previews."""

import math
from numbers import Real

import numpy as np

from .validation import (
    MAX_PREVIEW_DIMENSION,
    ImageArray,
    bounded_integer,
    validate_image,
    validate_preview,
)


def make_preview(image: ImageArray, max_dimension: int = MAX_PREVIEW_DIMENSION) -> ImageArray:
    """Sample nearest pixel centers without upscaling or copying the source.

    The longest side is capped at 1–1024 pixels. The shorter side is rounded
    to the nearest pixel (at least one). Sampling can alias fine detail, so
    compare blur scores using the same preview policy and scale.
    """
    validate_image(image)
    limit = bounded_integer(max_dimension, "max_dimension", 1, MAX_PREVIEW_DIMENSION)
    height, width = image.shape[:2]
    longest = max(height, width)
    if longest <= limit:
        return image.copy()

    out_height = max(1, (height * limit + longest // 2) // longest)
    out_width = max(1, (width * limit + longest // 2) // longest)
    rows = (2 * np.arange(out_height) + 1) * height // (2 * out_height)
    columns = (2 * np.arange(out_width) + 1) * width // (2 * out_width)
    return image[rows[:, None], columns[None, :]]


def to_grayscale(image: ImageArray) -> ImageArray:
    """Return independent uint8 grayscale using rounded BT.601 RGB weights."""
    validate_preview(image)
    if image.ndim == 2:
        return image.copy()
    weights = np.array([299, 587, 114], dtype=np.uint32)
    weighted = np.einsum("hwc,c->hw", image, weights)
    weighted += 500
    weighted //= 1000
    return weighted.astype(np.uint8)


def smooth(image: ImageArray) -> ImageArray:
    """Return a grayscale preview with a 3×3 box blur and replicated edges."""
    gray = np.pad(to_grayscale(image), 1, mode="edge")
    height, width = gray.shape[0] - 2, gray.shape[1] - 2
    sums = np.zeros((height, width), dtype=np.uint16)
    for row in range(3):
        for column in range(3):
            sums += gray[row:row + height, column:column + width]
    sums += 4
    sums //= 9
    return sums.astype(np.uint8)


def contrast_stretch(image: ImageArray) -> ImageArray:
    """Map the observed grayscale range to 0–255, preserving constant inputs."""
    gray = to_grayscale(image)
    minimum, maximum = int(gray.min()), int(gray.max())
    if minimum == maximum:
        return gray
    scaled = gray.astype(np.uint16)
    scaled -= minimum
    scaled *= 255
    scaled += (maximum - minimum) // 2
    scaled //= maximum - minimum
    return scaled.astype(np.uint8)


def adaptive_threshold(image: ImageArray, window_size: int = 15, offset: float = 0) -> ImageArray:
    """Return 255 where gray exceeds the clipped local mean minus offset.

    Use an integral image with an odd window of 3–63 pixels and a finite
    offset of 0–255. At edges, use only pixels inside the image.
    """
    size = bounded_integer(window_size, "window_size", 3, 63)
    if size % 2 == 0:
        raise ValueError("window_size must be odd")
    if isinstance(offset, bool) or not isinstance(offset, Real):
        raise TypeError("offset must be a real number")
    if not 0 <= offset <= 255 or not math.isfinite(offset):
        raise ValueError("offset must be finite and between 0 and 255")

    gray = to_grayscale(image)
    height, width = gray.shape
    integral = np.zeros((height + 1, width + 1), dtype=np.int32)
    np.cumsum(gray, axis=0, dtype=np.int32, out=integral[1:, 1:])
    np.cumsum(integral, axis=1, dtype=np.int32, out=integral)

    radius = size // 2
    rows, columns = np.arange(height), np.arange(width)
    top, bottom = np.maximum(0, rows - radius), np.minimum(height, rows + radius + 1)
    left, right = np.maximum(0, columns - radius), np.minimum(width, columns + radius + 1)
    sums = integral[bottom[:, None], right]
    sums -= integral[top[:, None], right]
    sums -= integral[bottom[:, None], left]
    sums += integral[top[:, None], left]
    counts = (bottom - top)[:, None] * (right - left)
    local_mean = sums / counts
    local_mean -= float(offset)
    return (gray > local_mean).astype(np.uint8) * 255
