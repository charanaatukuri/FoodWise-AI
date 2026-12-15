"""Scale declared nutrient evidence to an explicitly requested consumption amount."""

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_EVEN, localcontext

from ingredients.parser import ParseWarning, _normalize

from .calculator import (
    _HUNDRED, _ONE, _PRECISION, NutrientTotal, WholePacketResult, _Measure, _Scale,
    _closed, _group_nutrients, _packet_scales, _summarize,
)
from .parser import NutritionResult, _UNITS

MAX_PACKET_OR_SERVING_COUNT = Decimal("10000")
MAX_MASS_OR_VOLUME = Decimal("1000000")


@dataclass(frozen=True)
class ConsumptionQuantity:
    amount: Decimal
    unit: str


@dataclass(frozen=True)
class ConsumptionResult:
    requested: ConsumptionQuantity
    normalized_amount: Decimal
    normalized_unit: str
    nutrients: tuple[NutrientTotal, ...]
    whole_packet: WholePacketResult
    warnings: tuple[ParseWarning, ...]


def _request_scale(request: ConsumptionQuantity) -> tuple[str, Decimal, str, _Scale]:
    if not isinstance(request.amount, Decimal) or not request.amount.is_finite() or request.amount < 0:
        raise ValueError("Consumption requires a finite, nonnegative Decimal amount")
    if len(request.amount.as_tuple().digits) > 32 or (
        request.amount and not -24 <= request.amount.adjusted() <= 12
    ):
        raise ValueError("Consumption amount is outside the supported precision or magnitude")
    if not isinstance(request.unit, str):
        raise ValueError("Consumption requires an explicit unit")
    unit = _normalize(request.unit).casefold()
    amount = request.amount if request.amount else Decimal(0)
    divisor = _ONE
    maximum = MAX_PACKET_OR_SERVING_COUNT
    if unit in {"packet", "packets"}:
        basis, normalized_unit = "per_packet", "packets"
    else:
        unit_info = _UNITS.get(unit)
        if unit_info is None or unit_info[0] not in {"count", "mass", "volume"}:
            raise ValueError("Consumption requires an explicit packet, serving, mass or volume unit")
        dimension, normalized_unit, factor = unit_info
        amount *= factor
        if dimension == "count":
            basis = "per_serving"
        else:
            basis = "per_100_g" if dimension == "mass" else "per_100_ml"
            divisor = _HUNDRED
            maximum = MAX_MASS_OR_VOLUME
    if amount > maximum:
        raise ValueError("Consumption amount exceeds the supported maximum")
    formula = f"nutrient × consumed {normalized_unit}" + (" ÷ 100" if divisor == _HUNDRED else "")
    return basis, amount, normalized_unit, _Scale(
        amount, divisor, _closed(amount / divisor, amount / divisor), (), formula,
    )


def _combine(left: _Scale, right: _Scale, formula: str) -> _Scale:
    sources = tuple(dict.fromkeys((*left.sources, *right.sources)))
    return _Scale(
        left.numerator * right.numerator, left.denominator * right.denominator,
        _closed(left.interval.low.value * right.interval.low.value,
                left.interval.high.value * right.interval.high.value),
        sources, formula,
    )


def _inverse(scale: _Scale) -> _Scale:
    return _Scale(
        scale.denominator, scale.numerator,
        _closed(_ONE / scale.interval.high.value, _ONE / scale.interval.low.value),
        scale.sources, scale.formula,
    )


def _serving_bridge(serving: _Measure) -> tuple[str, _Scale]:
    mass = serving.source.amount.normalized_unit == "g"
    return (
        "per_100_g" if mass else "per_100_ml",
        _Scale(serving.value, _HUNDRED,
               _closed(serving.interval.low.value / _HUNDRED, serving.interval.high.value / _HUNDRED),
               (serving.source,), "serving size ÷ 100"),
    )


def _consumption_scales(
    basis: str, direct: _Scale, packet: dict[str, _Scale], serving: _Measure | None,
) -> dict[str, _Scale]:
    if not direct.numerator:
        zero = _Scale(Decimal(0), _ONE, _closed(Decimal(0), Decimal(0)), (), "zero consumption")
        return dict.fromkeys(("per_packet", "per_serving", "per_100_g", "per_100_ml"), zero)
    scales = {basis: direct}
    bridge = _serving_bridge(serving) if serving else None
    if bridge and basis == bridge[0]:
        scales["per_serving"] = _combine(
            direct, _inverse(bridge[1]), "per-serving nutrient × consumed quantity ÷ serving size",
        )
    packet_basis = basis if basis in packet else "per_serving"
    if packet_basis in scales and packet_basis in packet:
        packets = _combine(
            scales[packet_basis], _inverse(packet[packet_basis]),
            "consumed quantity ÷ matching quantity per packet",
        )
        for key, scale in packet.items():
            formula = f"({scale.formula}) × ({packets.formula})"
            scales.setdefault(key, _combine(scale, packets, formula))
    if bridge and basis == "per_serving" and bridge[0] not in scales:
        scales[bridge[0]] = _combine(
            scales["per_serving"], bridge[1],
            f"nutrient × ({scales['per_serving'].formula.removeprefix('nutrient × ')}) × serving size ÷ 100",
        )
    if basis == "per_100_g":
        scales.pop("per_100_ml", None)
    elif basis == "per_100_ml":
        scales.pop("per_100_g", None)
    return scales


def _blocked_bases(whole_packet: WholePacketResult, scales: dict[str, _Scale]) -> set[str]:
    conflicting_spans = {
        warning.span for warning in whole_packet.warnings if warning.code == "conflicting_package_measures"
    }
    conflicts = {
        item.name for item in whole_packet.package_measures if item.amount.span in conflicting_spans
    }
    blocked = set()
    if "net_quantity" in conflicts:
        blocked.update(("per_100_g", "per_100_ml"))
    if (
        conflicts
        or any(warning.code == "conflicting_serving_counts" for warning in whole_packet.warnings)
    ) and "per_serving" not in scales:
        blocked.add("per_serving")
    return blocked


def calculate_consumption(parsed: NutritionResult, request: ConsumptionQuantity) -> ConsumptionResult:
    """Calculate nutrient totals for the request, retaining whole-packet evidence separately."""
    warnings = list(parsed.warnings)
    with localcontext() as context:
        context.prec = _PRECISION
        context.rounding = ROUND_HALF_EVEN
        basis, amount, unit, direct = _request_scale(request)
        packet_scales, serving = _packet_scales(parsed, warnings)
        grouped = _group_nutrients(parsed)
        disputed_net = any(item.has_unit_conflict for item in parsed.package_measures)
        packet_totals = tuple(
            _summarize(name, rows, packet_scales, warnings, disputed_net=disputed_net)
            for name, rows in grouped.items()
        )
        whole_packet = WholePacketResult(packet_totals, parsed.package_measures, tuple(warnings))
        blocked = _blocked_bases(whole_packet, packet_scales)
        warnings = [warning for warning in warnings if warning.code != "unusable_nutrition_basis"]
        scales = _consumption_scales(basis, direct, packet_scales, serving)
        totals = []
        for packet_total in packet_totals:
            rows = grouped[packet_total.nutrient]
            conflict = packet_total.conflicted
            known_bases = {row.basis for row in rows if row.amount.status == "number" and row.basis != "unknown"}
            if len(known_bases) > 1 and blocked.intersection(known_bases):
                conflict = True
                warnings.append(ParseWarning("unresolved_basis_conflict", rows[0].name_span))
            if serving and not conflict:
                bridge_basis, bridge_scale = _serving_bridge(serving)
                if bridge_basis not in packet_scales or "per_serving" not in packet_scales:
                    # Check another shared reference even when no packet scale can link these bases.
                    common_rows = [row for row in rows if row.basis in {bridge_basis, "per_serving"}]
                    if {row.basis for row in common_rows} == {bridge_basis, "per_serving"}:
                        checked = _summarize(
                            packet_total.nutrient, common_rows,
                            {"per_serving": _Scale(_ONE, _ONE, _closed(_ONE, _ONE), (), "per serving"),
                             bridge_basis: bridge_scale}, warnings,
                        )
                        conflict = checked.conflicted
            total = _summarize(packet_total.nutrient, rows, scales, warnings, zero=not amount)
            if conflict and not total.conflicted:
                total = NutrientTotal(
                    total.nutrient, "unknown", None, None, None, None,
                    total.sources, total.calculations, conflicted=True,
                )
            totals.append(total)
    return ConsumptionResult(request, amount, unit, tuple(totals), whole_packet, tuple(dict.fromkeys(warnings)))
