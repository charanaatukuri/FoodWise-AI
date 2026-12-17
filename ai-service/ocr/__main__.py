"""Local interactive CLI. Stdout contains the private transcription JSON."""

import argparse
import json
import os
import subprocess
from dataclasses import asdict
from pathlib import Path

from .windows import Result, recognize


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("image", type=Path)
    parser.add_argument("--languages", nargs="+", choices=("eng", "tel", "hin"), required=True)
    args = parser.parse_args()
    languages = tuple(args.languages)
    java = (Path(os.environ["LOCALAPPDATA"]) / "FoodWiseTools" / "temurin-17.0.21.1+2"
            / "jdk-17.0.21.1+2" / "bin" / "java.exe")
    decoder = Path(__file__).resolve().parents[2] / "tools" / "ocr" / "LabelRaster.java"
    env = {k: os.environ[k] for k in ("SystemRoot", "TEMP", "TMP") if k in os.environ}
    try:
        decoded = subprocess.run([str(java), "-Xmx192m", "-Djava.awt.headless=true",
                                  str(decoder), str(args.image.resolve())], capture_output=True,
                                 timeout=20, env=env)
        result = (recognize(decoded.stdout, languages) if decoded.returncode == 0
                  else Result("", languages, error="image_rejected"))
    except (OSError, subprocess.TimeoutExpired):
        result = Result("", languages, error="decoder_unavailable_or_timed_out")
    print(json.dumps(asdict(result), ensure_ascii=True))
    return int(result.error is not None)


if __name__ == "__main__":
    raise SystemExit(main())
