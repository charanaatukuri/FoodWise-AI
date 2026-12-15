# Preprocessing and OCR evaluation plan

This phase supplies a synthetic numeric comparison and dataset tools. Real OCR evaluation starts after decoder, model and dependency approval and after a permission-cleared label set is reviewed.

## Paired comparison

For every evaluated photo, use the same detector, recognizer, language settings and confidence thresholds. Compare the orientation-corrected baseline with selected grayscale, mild smoothing, contrast stretching, and adaptive-threshold variants. Apply each variant independently from the same baseline and keep geometry mappings to original pixels. Choose variants and thresholds from development and validation only. Run the frozen holdout once for a reported configuration. Preserve failed reads and unreadable fields in the coverage report.

The synthetic harness produces eight deterministic arrays and five variants per array. Run it with the existing NumPy environment from `ai-service`:

```powershell
..\.venv\Scripts\python.exe -m evaluation synthetic --max-dimension 32
```

It reports raw brightness, contrast, Laplacian variance, dark and bright fractions, preview dimensions, preparation and variant latency, and a conservative working-buffer estimate. The estimate scales with preview dimensions and excludes original input bytes and interpreter overhead. It is not a measured peak working set. Grayscale reports can match the baseline because quality metrics are always computed in grayscale. Higher contrast or Laplacian variance is not evidence of better OCR.

## Metrics and denominators

| Metric | Future calculation |
|---|---|
| Character error rate (CER) | Sum Unicode code-point edit distances and divide by the count of reference code points after documented normalization. Report the denominator and recognition coverage. Retain character errors per script, including mixed-label cases. |
| Word error rate (WER) | Word edit distance divided by reference word count with a fixed, documented tokenizer. Report results by script and disclose tokenization limitations for joined text, labels and punctuation. |
| Ingredient precision and recall | Compare confirmed ingredient entities against reviewed references, using the same synonym and nested-ingredient rules on every variant. Report true positives, false positives and false negatives. Keep uncertain or unknown terms visible. |
| Exact nutrition extraction | Count a field correct only when the nutrient identity, exact numeric value, unit and basis all match. Report per-field value, unit and basis errors separately. Keep qualifiers and serving conversions out of the exact printed-value comparison. |
| Missed allergen statements | Count misses separately for reviewed explicit declarations and precautionary statements. Report each count and denominator, false positives, unreadable cases, and processing failures. Do not interpret silence or a missing field as absence of an allergen. |
| Latency and peak memory | Measure preprocessing, OCR, and total wall time. Record hardware, versions, input and preview sizes, cold and warm runs, median and p95, and process peak working set. Measure sequentially first, then under both approved upload slots before enabling the request path. |

## Text handling

Keep raw source transcription and raw prediction as UTF-8. For scored comparisons, apply Unicode NFC and normalize line endings. Use a documented whitespace policy and retain a strict score for digit, decimal separator, unit and punctuation differences. Preserve Telugu and Devanagari vowel signs, combining marks and conjunct behavior. Avoid general transliteration, diacritic removal, or global NFKC substitution. Keep exact printed digits, decimal precision and qualifiers in the annotations. A reviewed numeric parser may additionally map equivalent native decimal digits to ASCII for a separate numeric-value score.

Report English, Telugu, Hindi, and mixed labels separately with product, image, field and text counts. Use reviewed region tags when computing script-specific scores on mixed images, with a separate mixed-document score that measures whole-page reading order. Log omissions and unscorable regions and report which rows each denominator excludes. Identify shared Latin text and numeric fields explicitly, so the same content does not silently dominate multiple script strata.

An initial holdout of about six products can reveal errors and suggest follow-up work. It does not support a broad claim about OCR accuracy or allergen reliability. Keep actual annotations and evaluation results private under the rights manifest. See [dataset collection and schema](DATASET_COLLECTION_GUIDE.md).
