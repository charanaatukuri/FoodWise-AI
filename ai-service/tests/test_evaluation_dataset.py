import hashlib
from copy import deepcopy
from pathlib import Path

import pytest

from evaluation.dataset import DatasetError, load_jsonl, validate_dataset
from evaluation.splits import create_split, freeze_split, split_summary, verify_split

FIXTURES = Path(__file__).parent / "fixtures" / "evaluation"


@pytest.fixture
def records():
    return tuple(load_jsonl(FIXTURES / f"{name}.jsonl") for name in ("products", "annotations", "rights"))


def test_synthetic_jsonl_and_streamed_checksum(tmp_path, records):
    _, images, _ = records
    source = tmp_path / images[0]["image_path"]
    source.parent.mkdir(parents=True)
    source.write_bytes(b"abc")
    dataset = validate_dataset(tmp_path, *records, verify_files=True)
    image = dataset.images["synthetic-view-01"]
    assert image["nutrition"]["fields"][0]["value"]["printed"] == "12.0"
    assert "నమూనా" in image["ground_truth"]["printed"]
    assert image["precautionary_allergens"] == {"status": "missing", "printed": None}
    source.write_bytes(b"changed")
    with pytest.raises(DatasetError, match="actual file SHA-256"):
        validate_dataset(tmp_path, *records, verify_files=True)


@pytest.mark.parametrize("contents", ["[]", "{not json}", '{"id":1,"id":2}', '{"n": NaN}'])
def test_rejects_malformed_jsonl(tmp_path, contents):
    manifest = tmp_path / "bad.jsonl"
    manifest.write_text(contents, encoding="utf-8")
    with pytest.raises(DatasetError, match="bad.jsonl:1"):
        load_jsonl(manifest)


@pytest.mark.parametrize("path", ["../escape.png", "raw/../label.jpg", "C:/label.jpg", r"raw\label.jpg", "/label.jpg", "raw//a.png", "raw/NUL.jpg"])
def test_rejects_unsafe_paths(tmp_path, records, path):
    records[1][0]["image_path"] = path
    with pytest.raises(DatasetError, match="image_path"):
        validate_dataset(tmp_path, *records)


def test_resolved_path_must_remain_inside_workspace(tmp_path, records, monkeypatch):
    resolve = Path.resolve
    relative = records[1][0]["image_path"]
    candidate = resolve(tmp_path) / relative

    def resolves_like_link(path, *args, **kwargs):
        if path == candidate:
            return resolve(tmp_path).parent / "outside-workspace.jpg"
        return resolve(path, *args, **kwargs)

    monkeypatch.setattr(Path, "resolve", resolves_like_link)
    with pytest.raises(DatasetError, match="resolves outside"):
        validate_dataset(tmp_path, *records)


@pytest.mark.parametrize(("field", "value", "message"), [
    ("product_id", "not-listed", "unknown product"),
    ("languages", ["fr"], "languages"),
    ("conditions", ["undocumented"], "conditions"),
    ("sha256", "invalid", "sha256"),
    ("regions", [], "unreadable_region_ids"),
    ("dimensions", {"width": 1, "height": 1}, "coordinates"),
    ("declared_allergens", {"status": "unknown", "printed": "invented"}, "null values"),
    ("review_status", "verified", "review_status"),
])
def test_annotation_fields(tmp_path, records, field, value, message):
    records[1][0][field] = value
    with pytest.raises(DatasetError, match=message):
        validate_dataset(tmp_path, *records)


def test_required_field_is_reported(tmp_path, records):
    del records[1][0]["session_id"]
    with pytest.raises(DatasetError, match="missing fields session_id"):
        validate_dataset(tmp_path, *records)


@pytest.mark.parametrize(("key", "value"), [("unit", "scoop"), ("basis", "guessed"), ("value", {"status": "present", "printed": "12.0", "normalized": 12})])
def test_nutrition_requires_printed_and_controlled_fields(tmp_path, records, key, value):
    records[1][0]["nutrition"]["fields"][0][key] = value
    with pytest.raises(DatasetError, match="nutrition"):
        validate_dataset(tmp_path, *records)


@pytest.mark.parametrize(("key", "value", "message"), [
    ("may_evaluate", False, "do not permit evaluation"),
    ("may_redistribute", "no", "expected a boolean"),
    ("collected_on", "2026-02-30", "invalid collected_on"),
    ("sha256", "f" * 64, "mismatched rights"),
    ("image_id", "wrong-image", "mismatched rights"),
])
def test_rights_are_bound_to_the_image_and_hash(tmp_path, records, key, value, message):
    records[2][0][key] = value
    with pytest.raises(DatasetError, match=message):
        validate_dataset(tmp_path, *records)


def test_missing_rights_record_is_rejected(tmp_path, records):
    records[2].clear()
    with pytest.raises(DatasetError, match="missing or mismatched rights"):
        validate_dataset(tmp_path, *records)


def test_duplicate_ids_fail(tmp_path, records):
    records[1].append(deepcopy(records[1][0]))
    with pytest.raises(DatasetError, match="duplicate image_id"):
        validate_dataset(tmp_path, *records)


def _catalog(records, count):
    products, images, rights = [], [], []
    for index in range(count):
        product_id = f"synthetic-{index}"
        products.append({"schema_version": 1, "product_id": product_id})
        for view in range(2):
            image_id = f"{product_id}-view-{view}"
            digest = hashlib.sha256(image_id.encode()).hexdigest()
            rights_id = f"rights-{image_id}"
            image = deepcopy(records[1][0])
            image.update(product_id=product_id, image_id=image_id, image_path=f"raw/{image_id}.bin",
                         rights_id=rights_id, sha256=digest)
            if view:
                image.update(origin="derived", source_image_id=f"{product_id}-view-0")
            images.append(image)
            rights.append(dict(records[2][0], rights_id=rights_id, image_id=image_id, sha256=digest))
    return products, images, rights


def test_identical_content_is_rejected_even_across_products(tmp_path, records):
    products, images, rights = _catalog(records, 2)
    images[-1]["sha256"] = rights[-1]["sha256"] = images[0]["sha256"]
    with pytest.raises(DatasetError, match="duplicate file hash"):
        validate_dataset(tmp_path, products, images, rights)


def test_derivative_cannot_reference_a_different_product(tmp_path, records):
    products, images, rights = _catalog(records, 2)
    images[-1]["source_image_id"] = images[0]["image_id"]
    with pytest.raises(DatasetError, match="original of the same product"):
        validate_dataset(tmp_path, products, images, rights)


def test_derivative_cannot_expand_redistribution_rights(tmp_path, records):
    products, images, rights = _catalog(records, 1)
    rights[0]["may_redistribute"] = False
    with pytest.raises(DatasetError, match="cannot exceed original redistribution"):
        validate_dataset(tmp_path, products, images, rights)


def test_grouped_split_has_expected_counts_and_is_independent_of_row_order(tmp_path, records):
    products, images, rights = _catalog(records, 40)
    dataset = validate_dataset(tmp_path, products, images, rights)
    reversed_dataset = validate_dataset(tmp_path, products[::-1], images[::-1], rights[::-1])
    frozen = create_split(dataset, "fixed-test-seed")
    assert frozen == create_split(reversed_dataset, "fixed-test-seed")
    assert frozen["products"] != create_split(dataset, "different-seed")["products"]
    summary = split_summary(dataset, frozen)
    for split, count in {"development": 28, "validation": 6, "held_out": 6}.items():
        assert summary[split] == {"products": count, "images": count * 2,
                                  "language_images": dict.fromkeys(("en", "te", "hi", "mixed"), count * 2)}
    assignment = {image_id: frozen["products"][image["product_id"]] for image_id, image in dataset.images.items()}
    assert all(assignment[image_id] == assignment[image["source_image_id"]]
               for image_id, image in dataset.images.items() if image["origin"] == "derived")


def test_frozen_split_is_exclusive_and_detects_changes(tmp_path, records):
    dataset = validate_dataset(tmp_path, *records)
    path = tmp_path / "split.json"
    frozen = freeze_split(path, dataset)
    with pytest.raises(FileExistsError):
        freeze_split(path, dataset, "another-seed")
    altered = deepcopy(frozen)
    altered["products"]["synthetic-label-01"] = "held_out"
    with pytest.raises(DatasetError, match="assignments differ"):
        verify_split(dataset, altered)
    records[1][0]["conditions"] = ["clean"]
    changed = validate_dataset(tmp_path, *records)
    with pytest.raises(DatasetError, match="differs from the frozen split snapshot"):
        verify_split(changed, frozen)
