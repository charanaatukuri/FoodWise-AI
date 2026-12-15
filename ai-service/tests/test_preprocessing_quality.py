import math
import tracemalloc
from dataclasses import asdict

import pytest

np = pytest.importorskip("numpy")

from preprocessing import measure_quality, smooth, to_grayscale


@pytest.mark.parametrize(("level", "dark", "bright"), [(0, 1.0, 0.0), (127, 0.0, 0.0), (255, 0.0, 1.0)])
def test_constant_images_have_expected_brightness_and_no_variation(level, dark, bright):
    result = measure_quality(np.full((8, 12), level, dtype=np.uint8))
    assert result.mean_brightness == level
    assert result.brightness_stddev == result.percentile_contrast == result.laplacian_variance == 0
    assert len(result.histogram) == 256
    assert result.histogram[level] == sum(result.histogram) == 96
    assert result.dark_fraction == dark
    assert result.bright_fraction == bright


def test_rgb_grayscale_uses_documented_channel_order_and_rounding():
    patches = np.array([[[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255]]], dtype=np.uint8)
    before = patches.copy()
    np.testing.assert_array_equal(to_grayscale(patches), [[76, 150, 29, 255]])
    np.testing.assert_array_equal(patches, before)


def test_gradient_metrics_are_finite_and_match_the_measured_preview():
    source = np.tile(np.arange(256, dtype=np.uint8), (128, 1))
    before = source.copy()
    result = measure_quality(source)
    assert result.mean_brightness == 127.5
    # With each intensity repeated 128 times, P5 and P95 fall on bins 12 and 243.
    assert result.percentile_contrast == 231.0
    assert sum(result.histogram) == result.height * result.width
    assert result.histogram == (128,) * 256
    assert result.dark_fraction == result.bright_fraction == 16 / 256
    assert all(math.isfinite(value) for value in asdict(result).values() if isinstance(value, (int, float)))
    np.testing.assert_array_equal(source, before)


def test_sharp_edges_have_more_laplacian_variance_than_smoothed_edges():
    sharp = np.zeros((32, 32), dtype=np.uint8)
    sharp[:, 16:] = 255
    assert measure_quality(sharp).laplacian_variance > measure_quality(smooth(sharp)).laplacian_variance > 0


def test_checkerboard_has_more_laplacian_variance_than_a_constant():
    grid = (np.indices((8, 8)).sum(axis=0) % 2 * 255).astype(np.uint8)
    assert measure_quality(grid).laplacian_variance == 1_040_400
    assert measure_quality(grid[:1]).laplacian_variance == 0


def test_peak_tracked_allocations_do_not_scale_with_full_source_area():
    # A strided view has a large logical image size with only three source bytes.
    source = np.broadcast_to(np.array([20, 100, 200], dtype=np.uint8), (4000, 5000, 3))
    tracemalloc.start()
    try:
        result = measure_quality(source, 128)
        _, peak_bytes = tracemalloc.get_traced_memory()
    finally:
        tracemalloc.stop()
    assert (result.height, result.width) == (102, 128)
    assert sum(result.histogram) == 102 * 128
    assert peak_bytes < 1024 * 1024
