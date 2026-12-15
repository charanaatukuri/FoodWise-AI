import pytest

np = pytest.importorskip("numpy")

from preprocessing import make_preview, validate_image
from preprocessing.validation import MAX_IMAGE_PIXELS


@pytest.mark.parametrize("shape", [(2, 4), (2, 4, 3)])
def test_accepts_grayscale_and_rgb(shape):
    validate_image(np.zeros(shape, dtype=np.uint8))


@pytest.mark.parametrize(
    ("image", "error"),
    [
        ([[0]], TypeError),
        (np.ma.array([[0]], dtype=np.uint8, mask=True), TypeError),
        (np.zeros((0, 2), dtype=np.uint8), ValueError),
        (np.zeros((2,), dtype=np.uint8), ValueError),
        (np.zeros((2, 2, 4), dtype=np.uint8), ValueError),
        (np.zeros((2, 2, 1), dtype=np.uint8), ValueError),
        (np.zeros((2, 2), dtype=np.float32), TypeError),
        (np.zeros((2, 2), dtype=np.int16), TypeError),
    ],
)
def test_rejects_invalid_arrays(image, error):
    with pytest.raises(error):
        validate_image(image)


def test_checks_pixel_limit_without_allocating_source_image():
    pixel = np.uint8(0)
    validate_image(np.broadcast_to(pixel, (1, MAX_IMAGE_PIXELS)))
    with pytest.raises(ValueError, match="exceeds"):
        validate_image(np.broadcast_to(pixel, (1, MAX_IMAGE_PIXELS + 1)))


@pytest.mark.parametrize(("limit", "error"), [(0, ValueError), (1025, ValueError), (True, TypeError), (2.5, TypeError)])
def test_rejects_invalid_preview_limit(limit, error):
    with pytest.raises(error):
        make_preview(np.zeros((2, 2), dtype=np.uint8), limit)


def test_preview_preserves_aspect_ratio_with_rounding():
    image = np.broadcast_to(np.uint8(7), (301, 777, 3))
    preview = make_preview(image, 128)
    assert preview.shape == (50, 128, 3)
    assert abs(preview.shape[0] - 301 * 128 / 777) <= 0.5
    assert not np.shares_memory(preview, image)


def test_preview_samples_pixel_centers_and_keeps_a_narrow_image_nonempty():
    image = np.arange(12, dtype=np.uint8).reshape(1, 12)
    np.testing.assert_array_equal(make_preview(image, 4), [[1, 4, 7, 10]])


def test_preview_never_upscales_and_is_independent():
    image = np.full((2, 3), 5, dtype=np.uint8)
    preview = make_preview(image)
    np.testing.assert_array_equal(preview, image)
    assert not np.shares_memory(preview, image)
