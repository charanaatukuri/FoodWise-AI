import math

import pytest

np = pytest.importorskip("numpy")

from evaluation.synthetic import compare_preprocessing, synthetic_arrays


def test_synthetic_comparison_is_bounded_and_leaves_sources_intact():
    samples = synthetic_arrays()
    references = {key: value.copy() for key, value in samples.items()}
    result = compare_preprocessing(samples, max_dimension=32)
    assert len(result) == 40
    for case in result:
        assert max(case["width"], case["height"]) <= 32
        assert all(math.isfinite(value) for value in case.values() if isinstance(value, (int, float)))
        assert 0 <= case["dark_fraction"] + case["bright_fraction"] <= 1
        assert case["estimated_intermediate_bytes"] > 0
    for key, source in samples.items():
        np.testing.assert_array_equal(source, references[key])
    sharp = {(row["sample_id"], row["variant"]): row for row in result}
    assert sharp["sharp_edge", "baseline"]["laplacian_variance"] > sharp["sharp_edge", "smoothing"]["laplacian_variance"]
    assert sharp["narrow", "baseline"]["height"] == 1
