import pytest

np = pytest.importorskip("numpy")

from preprocessing import adaptive_threshold, contrast_stretch, smooth


def test_contrast_stretches_a_low_contrast_image_without_mutating_it():
    source = np.array([[100, 105, 110]], dtype=np.uint8)
    before = source.copy()
    np.testing.assert_array_equal(contrast_stretch(source), [[0, 128, 255]])
    np.testing.assert_array_equal(source, before)


def test_constant_contrast_stretch_preserves_intensity_in_independent_storage():
    source = np.full((4, 4), 90, dtype=np.uint8)
    result = contrast_stretch(source)
    np.testing.assert_array_equal(result, source)
    assert not np.shares_memory(result, source)


def test_smoothing_uses_replicated_edges_and_rounds_the_mean():
    source = np.array([[0, 90, 255]], dtype=np.uint8)
    before = source.copy()
    np.testing.assert_array_equal(smooth(source), [[30, 115, 200]])
    np.testing.assert_array_equal(source, before)


@pytest.mark.parametrize("window", [3, 7, 63])
def test_adaptive_threshold_matches_clipped_local_mean(window):
    source = np.array([[0, 32, 100], [50, 100, 120], [80, 255, 255]], dtype=np.uint8)
    before = source.copy()
    radius = window // 2
    expected = np.zeros_like(source)
    for row, col in np.ndindex(source.shape):
        local = source[max(0, row - radius):row + radius + 1, max(0, col - radius):col + radius + 1]
        expected[row, col] = 255 if source[row, col] > local.mean() - 3 else 0
    result = adaptive_threshold(source, window, 3)
    np.testing.assert_array_equal(result, expected)
    np.testing.assert_array_equal(source, before)
    assert result.dtype == np.uint8


@pytest.mark.parametrize(("window", "offset"), [(2, 0), (4, 0), (65, 0), (3, float("nan")), (3, -1), (3, 256)])
def test_adaptive_threshold_rejects_invalid_parameters(window, offset):
    with pytest.raises(ValueError):
        adaptive_threshold(np.zeros((3, 3), dtype=np.uint8), window, offset)


@pytest.mark.parametrize("transform", [adaptive_threshold, contrast_stretch, smooth])
def test_transforms_require_bounded_previews(transform):
    with pytest.raises(ValueError, match="make_preview"):
        transform(np.broadcast_to(np.uint8(0), (1025, 2)))
