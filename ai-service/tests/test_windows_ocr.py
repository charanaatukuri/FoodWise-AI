import pytest

from ocr import windows as ocr


def frame(w=1, h=1, stride=3, count=3):
    return ocr.HEADER.pack(b"FWR1", 1, 3, 0, w, h, stride, count) + b"abc"


def test_rgb_bytes_are_preserved():
    assert ocr.as_ppm(frame()) == b"P6\n1 1\n255\nabc"


@pytest.mark.parametrize("bad", [b"", frame(w=2049), frame(h=0), frame(stride=1),
                                  frame(count=2), frame() + b"!", b"BAD!" + frame()[4:]])
def test_invalid_frame(bad):
    assert ocr.recognize(bad, ("eng",)).error == "invalid_raster"


@pytest.mark.parametrize("languages", [(), ("deu",), ("eng", "eng")])
def test_languages_fail_closed(languages):
    assert ocr.recognize(frame(), languages).error == "unsupported_language_selection"


def test_model_fails_closed(tmp_path):
    with pytest.raises(ocr.OcrFailure, match="model_missing"):
        ocr.stage_models(tmp_path, tmp_path, ("hin",))
    (tmp_path / "hin.traineddata").write_bytes(b"wrong")
    with pytest.raises(ocr.OcrFailure, match="model_integrity_failed"):
        ocr.stage_models(tmp_path, tmp_path, ("hin",))


@pytest.mark.parametrize("blank_first", [False, True])
def test_offline_worker_transcription_contract(tmp_path, monkeypatch, blank_first):
    import hashlib

    if ocr.os.name != "nt":
        pytest.skip("Windows runtime layout")
    root = tmp_path / "FoodWiseTools"
    binary = root / "Tesseract-OCR" / "tesseract.exe"
    binary.parent.mkdir(parents=True)
    binary.write_bytes(b"fixture")
    monkeypatch.setenv("FOODWISE_TESSERACT_EXE", str(binary))
    monkeypatch.setattr(ocr, "EXE_SHA256", hashlib.sha256(b"fixture").hexdigest())
    models = root / "ocr-tessdata"
    monkeypatch.setenv("FOODWISE_TESSDATA_DIR", str(models))
    models.mkdir()
    (models / "eng.traineddata").write_bytes(b"fixture")
    monkeypatch.setattr(ocr, "MODELS", {"eng": (7, hashlib.sha256(b"fixture").hexdigest())})
    stored = []
    def transport(exe, directory, languages, data, **options):
        stored.append(directory)
        assert exe == binary and languages == ("eng",)
        assert (directory / "eng.traineddata").read_bytes() == b"fixture"
        assert data == b"P6\n1 1\n255\nabc"
        if blank_first and len(stored) == 1:
            return ""
        if blank_first:
            assert options["sparse"] and 0 < options["timeout"] <= 15
        return "INS 500(ii)\n1.05 mg\n"
    monkeypatch.setattr(ocr, "invoke", transport)
    result = ocr.recognize(frame(), ("eng",))
    assert result.text == "INS 500(ii)\n1.05 mg\n"
    assert result.recognition_models == ("eng",) and result.error is None
    assert len(stored) == (2 if blank_first else 1)
    assert not stored[0].exists()


@pytest.mark.skipif(ocr.os.name != "nt", reason="Windows runtime paths")
def test_missing_runtime_and_relative_override(tmp_path, monkeypatch):
    monkeypatch.setenv("FOODWISE_TESSDATA_DIR", str(tmp_path))
    monkeypatch.setenv("FOODWISE_TESSERACT_EXE", str(tmp_path / "missing.exe"))
    assert ocr.recognize(frame(), ("eng",)).error == "runtime_missing"
    monkeypatch.setenv("FOODWISE_TESSERACT_EXE", "tesseract.exe")
    assert ocr.recognize(frame(), ("eng",)).error == "invalid_runtime_path"
