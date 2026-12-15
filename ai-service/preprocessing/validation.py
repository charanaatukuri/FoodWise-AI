"""Shape, dtype, and resource limits for decoded images."""

from numbers import Integral

import numpy as np
from numpy.typing import NDArray

ImageArray = NDArray[np.uint8]
MAX_IMAGE_PIXELS = 20_000_000
MAX_PREVIEW_DIMENSION = 1024


def validate_image(image: ImageArray) -> None:
    """Validate uint8 (H, W) grayscale or (H, W, 3) RGB.

    Channel order cannot be detected from array values. The caller must supply
    RGB, never BGR, for three-channel arrays.
    """
    if type(image) is not np.ndarray:
        raise TypeError("Image must be a plain NumPy array without masks or subclass behavior")
    if image.dtype != np.uint8:
        raise TypeError("Image must have dtype uint8")
    if image.ndim != 2 and (image.ndim != 3 or image.shape[2] != 3):
        raise ValueError("Expected a grayscale (H, W) or RGB (H, W, 3) array")
    height, width = image.shape[:2]
    if not height or not width:
        raise ValueError("Image must not be empty")
    if height * width > MAX_IMAGE_PIXELS:
        raise ValueError(f"Image exceeds {MAX_IMAGE_PIXELS:,} pixels")


def validate_preview(image: ImageArray) -> None:
    """Require an image bounded by the preview limit before transforming it."""
    validate_image(image)
    if max(image.shape[:2]) > MAX_PREVIEW_DIMENSION:
        raise ValueError("Use make_preview before applying a transform above 1024 pixels")


def bounded_integer(value: int, name: str, minimum: int, maximum: int) -> int:
    """Validate and normalize an integer processing parameter."""
    if isinstance(value, bool) or not isinstance(value, Integral):
        raise TypeError(f"{name} must be an integer")
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}")
    return int(value)
