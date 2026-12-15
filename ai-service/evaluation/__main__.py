"""Command-line entry point for metadata, frozen splits, and the synthetic demo."""

import argparse
import json
from pathlib import Path

from .dataset import DatasetError, load_jsonl, validate_dataset
from .splits import freeze_split, SEED, split_summary


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("validate", help="Check JSONL metadata and optionally the original file hashes")
    freeze = commands.add_parser("freeze", help="Verify file hashes and create a split file once")
    for command in (check, freeze):
        command.add_argument("root", type=Path)
        command.add_argument("products", type=Path)
        command.add_argument("annotations", type=Path)
        command.add_argument("rights", type=Path)
    check.add_argument("--split", type=Path)
    check.add_argument("--verify-files", action="store_true")
    freeze.add_argument("output", type=Path)
    freeze.add_argument("--seed", default=SEED)
    demo = commands.add_parser("synthetic", help="Print numerical comparison results for generated arrays")
    demo.add_argument("--max-dimension", type=int, default=1024)
    args = parser.parse_args()
    try:
        if args.command == "synthetic":
            from .synthetic import compare_preprocessing, synthetic_arrays

            result = compare_preprocessing(synthetic_arrays(), args.max_dimension)
        else:
            dataset = validate_dataset(
                args.root, load_jsonl(args.products), load_jsonl(args.annotations), load_jsonl(args.rights),
                verify_files=args.command == "freeze" or args.verify_files,
            )
            if args.command == "freeze":
                result = split_summary(dataset, freeze_split(args.output, dataset, args.seed))
            elif args.split:
                with args.split.open(encoding="utf-8") as stream:
                    result = split_summary(dataset, json.load(stream))
            else:
                result = {"products": len(dataset.products), "images": len(dataset.images)}
    except (OSError, ValueError) as error:
        parser.exit(1, f"evaluation: {error}\n")
    print(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False))


if __name__ == "__main__":
    main()
