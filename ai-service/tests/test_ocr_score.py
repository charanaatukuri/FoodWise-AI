import pytest

from evaluation.ocr_score import score


def test_multilingual_strict_decimals_units_and_line_endings():
    reference = "తెలుగు हिन्दी\r\nINS 500(ii) 1.5 g"
    prediction = reference.replace("\r\n", "\n").replace("1.5 g", "15 mg")
    result = score(reference, prediction)
    assert result["character_errors"] == 2
    assert result["word_errors"] == 2
    assert result["reference_words"] == 6


def test_empty_prediction_counts_omissions_and_invalid_references_fail():
    assert score("Milk", "")["character_errors"] == 4
    with pytest.raises(ValueError):
        score(" ", "")
    with pytest.raises(ValueError):
        score("a" * 4000, "b" * 4000)
