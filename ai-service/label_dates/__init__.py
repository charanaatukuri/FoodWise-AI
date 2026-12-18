"""Printed date extraction for food labels."""

from .parser import DateKind, LabelDate, LabelDateResult, parse_label_dates

__all__ = ["DateKind", "LabelDate", "LabelDateResult", "parse_label_dates"]
