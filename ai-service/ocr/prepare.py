"""Prepare a label photo for text recognition: colour channel, contrast, direction and size. Arrays only."""

import numpy as np

TILE = 16
MAX_SIDE = 2048
MAX_PIXELS = 1_048_576
# Below this spread a tile is plain background or noise.
_TEXTURE = 10.0
# Another channel must beat grey clearly, so ordinary black on white stays grey.
_CLEARLY_BETTER = 1.15
# Grain above this level slows the reader down and hides print.
_GRAIN = 8.0
# Letters about this tall, in pixels, are read well.
_GOOD_TEXT_HEIGHT = 28


def _tiles(plane: np.ndarray, size: int = TILE) -> np.ndarray:
    """Small squares as rows x columns x pixels. Any part-square at the edge is left out."""
    size = min(size, *plane.shape)
    rows, columns = plane.shape[0] // size, plane.shape[1] // size
    return plane[:rows * size, :columns * size].reshape(rows, size, columns, size).swapaxes(1, 2).reshape(rows, columns, -1)


def to_grey(rgb: np.ndarray) -> np.ndarray:
    return (rgb @ np.array([0.299, 0.587, 0.114], dtype=np.float32)).round().astype(np.uint8)


def choose_channel(rgb: np.ndarray) -> tuple[str, np.ndarray]:
    """The plane with the strongest contrast inside small areas, where print is."""
    planes = {"grey": to_grey(rgb), "red": rgb[..., 0], "green": rgb[..., 1], "blue": rgb[..., 2]}
    spread = {name: _tiles(plane).std(axis=2, dtype=np.float32) for name, plane in planes.items()}
    printed = np.maximum.reduce(list(spread.values())) > _TEXTURE
    if not printed.any():
        return "grey", planes["grey"]
    scores = {name: float(value[printed].mean()) for name, value in spread.items()}
    best = max(scores, key=scores.get)
    if scores[best] < scores["grey"] * _CLEARLY_BETTER:
        best = "grey"
    return best, planes[best]


def stretch(plane: np.ndarray) -> np.ndarray:
    low, high = np.percentile(plane, (0.5, 99.5))
    if high - low < 2:
        return plane.copy()
    return (np.clip((plane.astype(np.float32) - low) / (high - low), 0, 1) * 255).round().astype(np.uint8)


def text_is_lighter(plane: np.ndarray) -> bool:
    """Background fills most of a small area, so its median sits on the background side of the middle."""
    tiles = _tiles(plane, TILE * 2).astype(np.float32)
    low, high = tiles.min(axis=2), tiles.max(axis=2)
    weight = np.where(tiles.std(axis=2) > _TEXTURE, high - low, 0)
    return float((np.sign((low + high) / 2 - np.median(tiles, axis=2)) * weight).sum()) > 0


def dark_text(rgb: np.ndarray) -> np.ndarray:
    """One plane with dark print on a light background."""
    _, plane = choose_channel(rgb)
    plane = stretch(plane)
    return even_light(soften(255 - plane if text_is_lighter(plane) else plane))


def soften(plane: np.ndarray) -> np.ndarray:
    """Smooth a grainy photo, such as one taken in poor light. A clean photo is returned unchanged."""
    if min(plane.shape) < 3:
        return plane
    image = plane.astype(np.float32)
    detail = 4 * image[1:-1, 1:-1] - image[:-2, 1:-1] - image[2:, 1:-1] - image[1:-1, :-2] - image[1:-1, 2:]
    # The usual spread of grain, estimated from the median so that print does not count.
    grain = float(np.median(np.abs(detail))) / (0.6745 * 20 ** 0.5)
    if grain < _GRAIN:
        return plane
    for _ in range(1 if grain < 2 * _GRAIN else 2):
        image = np.pad(image, 1, mode="edge")
        image = (image[:-2] + 2 * image[1:-1] + image[2:]) / 4
        image = (image[:, :-2] + 2 * image[:, 1:-1] + image[:, 2:]) / 4
    return image.round().astype(np.uint8)


def even_light(plane: np.ndarray) -> np.ndarray:
    """Lift shaded areas to one background level. Very dark areas are lifted only in part."""
    background = np.percentile(_tiles(plane, TILE * 3), 80, axis=2).round().astype(np.uint8)
    if float(background.max()) - float(background.min()) < 40:
        return plane
    level = resize(background, *plane.shape).astype(np.float32)
    return np.clip(plane * (235 / np.maximum(level, 64)), 0, 255).round().astype(np.uint8)


def resize(plane: np.ndarray, height: int, width: int) -> np.ndarray:
    """Average when shrinking, so thin strokes survive, then interpolate to the exact size."""
    step = min(plane.shape[0] // height, plane.shape[1] // width)
    image = plane.astype(np.float32)
    if step > 1:
        rows, columns = plane.shape[0] // step, plane.shape[1] // step
        image = image[:rows * step, :columns * step].reshape(rows, step, columns, step).mean(axis=(1, 3))

    def positions(new: int, old: int):
        at = np.clip((np.arange(new, dtype=np.float32) + 0.5) * old / new - 0.5, 0, old - 1)
        first = at.astype(int)
        return first, np.minimum(first + 1, old - 1), at - first

    top, bottom, down = positions(height, image.shape[0])
    left, right, across = positions(width, image.shape[1])
    image = image[top] * (1 - down)[:, None] + image[bottom] * down[:, None]
    image = image[:, left] * (1 - across) + image[:, right] * across
    return image.round().astype(np.uint8)


def small_copy(plane: np.ndarray, side: int = 640) -> np.ndarray:
    scale = side / max(plane.shape)
    if scale >= 1:
        return plane
    return resize(plane, max(1, round(plane.shape[0] * scale)), max(1, round(plane.shape[1] * scale)))


def turn(plane: np.ndarray, degrees: int) -> np.ndarray:
    """Turn the photo clockwise."""
    return np.rot90(plane, -(degrees // 90))


def trim(plane: np.ndarray) -> np.ndarray:
    """Remove plain borders. One spare square is kept on every side."""
    size = min(TILE, *plane.shape)
    # Filling up the last part-squares means print at the very edge is checked too.
    filled = np.pad(plane, [(0, -length % size) for length in plane.shape], mode="edge")
    marked = _tiles(filled, size).std(axis=2, dtype=np.float32) > _TEXTURE / 2
    if not marked.any():
        return plane
    edges = []
    for axis in (1, 0):
        found = np.flatnonzero(marked.any(axis=axis))
        edges.append(slice(max(0, (int(found[0]) - 1) * size), (int(found[-1]) + 2) * size))
    return plane[edges[0], edges[1]]


def enlarge(plane: np.ndarray, text_height: float | None) -> np.ndarray:
    """Make small print bigger, inside the size limits of the reader."""
    if not text_height or text_height >= _GOOD_TEXT_HEIGHT * 0.75:
        return plane
    height, width = plane.shape
    scale = min(_GOOD_TEXT_HEIGHT / text_height, 3.0, MAX_SIDE / max(height, width), (MAX_PIXELS / (height * width)) ** 0.5)
    return resize(plane, int(height * scale), int(width * scale)) if scale >= 1.1 else plane
