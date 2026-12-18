"""Calculate packet totals using only compatible, printed label evidence."""

from dataclasses import dataclass
from decimal import Decimal, ROUND_CEILING, ROUND_FLOOR, ROUND_HALF_EVEN, localcontext
from typing import Literal

from ingredients.parser import ParseWarning, _normalize

from .parser import Amount, NutritionResult, NutritionValue, PackageMeasure, _UNITS

_ONE = Decimal(1)
_HUNDRED = Decimal(100)
_PRECISION = 60
_BOUNDS = {"<", "<=", "≤", ">", ">=", "≥"}


@dataclass(frozen=True)
class Bound:
    value: Decimal
    inclusive: bool


@dataclass(frozen=True)
class NutritionCalculation:
    source: NutritionValue
    package_sources: tuple[PackageMeasure, ...]
    formula: str
    multiplier: Decimal
    value: Decimal
    unit: str
    qualifier: str | None


@dataclass(frozen=True)
class NutrientTotal:
    nutrient: str
    status: Literal["value", "bounded", "unknown"]
    unit: str | None
    value: Decimal | None
    lower: Bound | None
    upper: Bound | None
    sources: tuple[NutritionValue, ...]
    calculations: tuple[NutritionCalculation, ...]
    selected_calculation: int | None = None
    conflicted: bool = False


# Keep the existing whole-packet API names available.
PacketCalculation = NutritionCalculation
PacketNutrient = NutrientTotal


@dataclass(frozen=True)
class WholePacketResult:
    nutrients: tuple[PacketNutrient, ...]
    package_measures: tuple[PackageMeasure, ...]
    warnings: tuple[ParseWarning, ...]


@dataclass(frozen=True)
class PerHundredValue:
    """One printed per-serving value scaled to 100 g or 100 mL, with the range its rounding allows."""
    source: NutritionValue
    value: Decimal
    lower: Decimal
    upper: Decimal
    unit: str
    qualifier: str | None


@dataclass(frozen=True)
class PerHundredResult:
    basis: Literal["per_100_g", "per_100_ml"]
    serving_size: PackageMeasure
    formula: str
    values: tuple[PerHundredValue, ...]


@dataclass(frozen=True)
class _Interval:
    low: Bound
    high: Bound


@dataclass(frozen=True)
class _Measure:
    source: PackageMeasure
    value: Decimal
    interval: _Interval


@dataclass(frozen=True)
class _Scale:
    numerator: Decimal
    denominator: Decimal
    interval: _Interval
    sources: tuple[PackageMeasure, ...]
    formula: str


def _closed(low: Decimal, high: Decimal) -> _Interval:
    return _Interval(Bound(low, True), Bound(high, True))


_IDENTITY = _Scale(_ONE, _ONE, _closed(_ONE, _ONE), (), "declared per packet")


def _merge(left: _Interval, right: _Interval) -> _Interval | None:
    low = max((left.low, right.low), key=lambda bound: (bound.value, not bound.inclusive))
    high = min((left.high, right.high), key=lambda bound: (bound.value, bound.inclusive))
    if low.value > high.value or (low.value == high.value and not (low.inclusive and high.inclusive)):
        return None
    return _Interval(low, high)


def _half_step(amount: Amount) -> Decimal:
    """Half of the last printed digit, converted to the normalized unit."""
    printed = amount.value if amount.value is not None else amount.normalized_value
    assert printed is not None and printed.is_finite()
    unit = _normalize(amount.original_unit).casefold() if amount.original_unit and amount.value is not None else ""
    unit_info = _UNITS.get(unit)
    factor = unit_info[2] if unit_info else _ONE
    return _ONE.scaleb(printed.as_tuple().exponent) * factor / 2


def _reported_interval(amount: Amount, value: Decimal) -> _Interval:
    half_step = _half_step(amount)
    return _closed(max(Decimal(0), value - half_step), value + half_step)


def _measure(
    items: list[PackageMeasure], warnings: list[ParseWarning],
) -> _Measure | None:
    selected: _Measure | None = None
    overlap: _Interval | None = None
    rejected = False
    for item in items:
        amount = item.amount
        if item.has_unit_conflict:
            rejected = True
            continue
        if amount.status in {"missing", "trace"}:
            continue
        value = amount.normalized_value
        expected = {"servings"} if item.name == "servings_per_packet" else {"g", "mL"}
        if (
            amount.status != "number" or value is None or not value.is_finite() or value <= 0
            or amount.normalized_unit not in expected or amount.qualifier is not None
            or (amount.value is not None and (not amount.value.is_finite() or amount.value <= 0))
        ):
            warnings.append(ParseWarning("invalid_package_measure", amount.span))
            rejected = True
            continue
        interval = _closed(value, value) if item.name == "servings_per_packet" else _reported_interval(amount, value)
        combined = _merge(overlap, interval) if overlap else interval
        if combined is None or (selected and selected.source.amount.normalized_unit != amount.normalized_unit):
            warnings.append(ParseWarning("conflicting_package_measures", amount.span))
            rejected = True
        else:
            overlap = combined
        if selected is None or _half_step(amount) < _half_step(selected.source.amount):
            selected = _Measure(item, value, interval)
    return selected if not rejected else None


def _serving_scale(
    net: _Measure | None, serving: _Measure | None, declared: _Measure | None,
    count_items: list[PackageMeasure], warnings: list[ParseWarning],
) -> _Scale | None:
    if not declared and any(item.amount.status not in {"missing", "trace"} for item in count_items):
        return None
    derived: _Scale | None = None
    if net and serving:
        if net.source.amount.normalized_unit != serving.source.amount.normalized_unit:
            warnings.append(ParseWarning("incompatible_serving_quantities", serving.source.amount.span))
        else:
            limits = _closed(
                net.interval.low.value / serving.interval.high.value,
                net.interval.high.value / serving.interval.low.value,
            )
            derived = _Scale(net.value, serving.value, limits, (net.source, serving.source),
                             "nutrient × net quantity ÷ serving size")
    if not declared:
        return derived
    if derived and _merge(declared.interval, derived.interval) is None:
        warnings.append(ParseWarning("conflicting_serving_counts", declared.source.amount.span))
        return None
    sources = (declared.source, *derived.sources) if derived else (declared.source,)
    return _Scale(declared.value, _ONE, declared.interval, sources, "nutrient × declared servings per packet")


def _candidate(
    row: NutritionValue, scale: _Scale, warnings: list[ParseWarning],
) -> tuple[PacketCalculation, _Interval, _Interval] | None:
    amount = row.amount
    value, unit, qualifier = amount.normalized_value, amount.normalized_unit, amount.qualifier
    if (
        value is None or not value.is_finite() or value < 0
        or unit not in {"g", "kJ"} or (row.nutrient == "energy") != (unit == "kJ")
        or (amount.value is not None and (not amount.value.is_finite() or amount.value < 0))
        or (qualifier is not None and qualifier not in _BOUNDS)
    ):
        warnings.append(ParseWarning("unusable_nutrient_value", amount.span))
        return None
    # When a quotient repeats, round a bound outwards at the calculation precision.
    with localcontext() as context:
        if qualifier in {"<", "<=", "≤"}:
            context.rounding = ROUND_CEILING
        elif qualifier in {">", ">=", "≥"}:
            context.rounding = ROUND_FLOOR
        total = value * scale.numerator / scale.denominator
    if qualifier in {"<", "<=", "≤"}:
        raw_limits = _Interval(Bound(Decimal(0), True), Bound(value, qualifier != "<"))
        limits = _Interval(Bound(Decimal(0), True), Bound(total, qualifier != "<"))
    elif qualifier in {">", ">=", "≥"}:
        raw_limits = _Interval(Bound(value, qualifier != ">"), Bound(Decimal("Infinity"), False))
        limits = _Interval(Bound(total, qualifier != ">"), Bound(Decimal("Infinity"), False))
    else:
        raw_limits = _reported_interval(amount, value)
        limits = _closed(raw_limits.low.value * scale.interval.low.value, raw_limits.high.value * scale.interval.high.value)
    if raw_limits.low.value == raw_limits.high.value and not (raw_limits.low.inclusive and raw_limits.high.inclusive):
        warnings.append(ParseWarning("unusable_nutrient_value", amount.span))
        return None
    if scale.numerator == 0:
        limits = _closed(Decimal(0), Decimal(0))
    return PacketCalculation(
        row, scale.sources, scale.formula, scale.numerator / scale.denominator, total, unit, qualifier,
    ), limits, raw_limits


def _summarize(
    nutrient: str, rows: list[NutritionValue], scales: dict[str, _Scale], warnings: list[ParseWarning],
    *, zero: bool = False, disputed_net: bool = False,
) -> NutrientTotal:
    candidates: list[PacketCalculation] = []
    overlap: _Interval | None = None
    bounds: _Interval | None = None
    by_basis: dict[str, _Interval] = {}
    conflict = False
    for row in rows:
        if row.amount.status != "number":
            continue
        scale = scales.get(row.basis)
        if scale is None:
            warnings.append(ParseWarning("unusable_nutrition_basis", row.amount.span))
        candidate = _candidate(row, scale or _IDENTITY, warnings)
        if candidate is None:
            continue
        calculation, interval, raw_interval = candidate
        previous = (_merge(overlap, interval) if overlap else interval) if scale else overlap
        prior_basis = by_basis.get(row.basis)
        within_basis = _merge(prior_basis, raw_interval) if prior_basis else raw_interval
        if (scale is not None and previous is None) or within_basis is None:
            warnings.append(ParseWarning("conflicting_nutrition_values", row.amount.span))
            conflict = True
        else:
            overlap = previous
            by_basis[row.basis] = within_basis
        if scale is None:
            continue
        if calculation.qualifier is not None and not zero:
            bounds = _merge(bounds, interval) if bounds else interval
        candidates.append(calculation)

    sources, evidence = tuple(rows), tuple(candidates)
    if disputed_net and len(by_basis) > 1 and any(
        basis in by_basis and basis not in scales for basis in ("per_100_g", "per_100_ml")
    ):
        warnings.append(ParseWarning("unresolved_basis_conflict", rows[0].name_span))
        conflict = True
    if conflict or not evidence:
        return NutrientTotal(nutrient, "unknown", None, None, None, None, sources, evidence, conflicted=conflict)
    unit = evidence[0].unit
    numeric = sorted(
        (index for index, item in enumerate(evidence) if item.qualifier is None or zero),
        key=lambda index: evidence[index].source.basis != "per_packet",
    )
    for index in numeric:
        item = evidence[index]
        if bounds is None or _merge(bounds, _closed(item.value, item.value)) is not None:
            return PacketNutrient(nutrient, "value", unit, item.value, None, None, sources, evidence, index)
    if bounds is not None:
        if numeric:
            warnings.append(ParseWarning("rounded_value_outside_bound", evidence[numeric[0]].source.amount.span))
        lower = bounds.low if any(item.qualifier in {">", ">=", "≥"} for item in evidence) else None
        upper = bounds.high if bounds.high.value.is_finite() else None
        return PacketNutrient(nutrient, "bounded", unit, None, lower, upper, sources, evidence)
    return PacketNutrient(nutrient, "unknown", None, None, None, None, sources, evidence)


def _packet_scales(
    parsed: NutritionResult, warnings: list[ParseWarning],
) -> tuple[dict[str, _Scale], _Measure | None]:
    measurements = {
        key: [item for item in parsed.package_measures if item.name == key]
        for key in ("net_quantity", "serving_size", "servings_per_packet")
    }
    net, serving, declared = (_measure(items, warnings) for items in measurements.values())
    scales = {"per_packet": _IDENTITY}
    if net:
        mass = net.source.amount.normalized_unit == "g"
        basis = "per_100_g" if mass else "per_100_ml"
        interval = _closed(net.interval.low.value / _HUNDRED, net.interval.high.value / _HUNDRED)
        formula = "nutrient × net grams ÷ 100" if mass else "nutrient × net millilitres ÷ 100"
        scales[basis] = _Scale(net.value, _HUNDRED, interval, (net.source,), formula)
    servings = _serving_scale(net, serving, declared, measurements["servings_per_packet"], warnings)
    if servings:
        scales["per_serving"] = servings
    return scales, serving


def _group_nutrients(parsed: NutritionResult) -> dict[str, list[NutritionValue]]:
    grouped: dict[str, list[NutritionValue]] = {}
    for row in parsed.values:
        if row.kind == "nutrient":
            grouped.setdefault(row.nutrient, []).append(row)
    return grouped


def calculate_per_hundred(parsed: NutritionResult) -> PerHundredResult | None:
    """Scale per-serving values to 100 g or 100 mL.

    Used only when the label prints no values per 100 and prints one serving weight or volume.
    A per-container column is never used, and a serving weight is never assumed.
    """
    rows = [row for row in parsed.values if row.kind == "nutrient" and row.amount.status == "number"]
    if any(row.basis in {"per_100_g", "per_100_ml"} for row in rows):
        return None
    with localcontext() as context:
        context.prec = _PRECISION
        context.rounding = ROUND_HALF_EVEN
        serving = _measure([item for item in parsed.package_measures if item.name == "serving_size"], [])
        if serving is None or serving.interval.low.value <= 0:
            return None
        values = []
        for row in rows:
            value, unit = row.amount.normalized_value, row.amount.normalized_unit
            if row.basis != "per_serving" or value is None or not value.is_finite() or unit is None:
                continue
            printed = _reported_interval(row.amount, value)
            values.append(PerHundredValue(
                row, value * _HUNDRED / serving.value,
                printed.low.value * _HUNDRED / serving.interval.high.value,
                printed.high.value * _HUNDRED / serving.interval.low.value,
                unit, row.amount.qualifier,
            ))
    if not values:
        return None
    mass = serving.source.amount.normalized_unit == "g"
    return PerHundredResult(
        "per_100_g" if mass else "per_100_ml", serving.source,
        "nutrient × 100 ÷ serving size", tuple(values),
    )


def calculate_whole_packet(parsed: NutritionResult) -> WholePacketResult:
    """Scale declared nutrients to one packet. Daily-value percentages are excluded."""
    warnings = list(parsed.warnings)
    with localcontext() as context:
        context.prec = _PRECISION
        context.rounding = ROUND_HALF_EVEN
        scales, _ = _packet_scales(parsed, warnings)
        disputed_net = any(item.has_unit_conflict for item in parsed.package_measures)
        nutrients = tuple(
            _summarize(name, rows, scales, warnings, disputed_net=disputed_net)
            for name, rows in _group_nutrients(parsed).items()
        )
    return WholePacketResult(nutrients, parsed.package_measures, tuple(warnings))
