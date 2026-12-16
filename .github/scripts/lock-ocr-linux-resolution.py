"""Match an APT simulation to the authenticated Noble package indexes."""

import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys


POCKETS = ("noble-security", "noble-updates", "noble")
SNAPSHOT = "20261216T000000Z"


def selected_packages(report):
    selected = {}
    for line in (report / "base-packages.tsv").read_text().splitlines():
        state, name, arch, version = line.split("\t")
        if state == "installed":
            selected[name] = (arch, version)

    for line in (report / "apt-simulation.txt").read_text().splitlines():
        if line.startswith("Remv "):
            raise ValueError(f"Package removal in simulation: {line}")
        if not line.startswith("Inst "):
            continue
        match = re.fullmatch(r"Inst ([\w+.-]+)(?::amd64)?(?: \[[^\]]+\])? \((\S+) .*\[(amd64|all)\]\)", line)
        if not match:
            raise ValueError(f"Unrecognized simulated package operation: {line}")
        name, version, arch = match.groups()
        if name in selected:
            previous_arch, previous_version = selected[name]
            comparison = subprocess.run(["dpkg", "--compare-versions", version, "lt", previous_version]).returncode
            if arch != previous_arch or comparison != 1:
                raise ValueError(f"Downgrade, architecture change or invalid revision for {name}")
        selected[name] = (arch, version)

    for entry in (report / "requested-packages.txt").read_text().splitlines():
        name, _, pin = entry.partition("=")
        if name not in selected or (pin and selected[name][1] != pin):
            raise ValueError(f"Missing requested package or wrong revision: {entry}")
    return selected


def package_records(index):
    # Relevant Debian control fields are single-line. Skip continuations such as Description.
    fields = {}
    with index.open(encoding="utf-8") as stream:
        for line in stream:
            if not line.strip():
                if fields:
                    yield fields
                fields = {}
            elif not line[0].isspace():
                name, separator, value = line.rstrip("\n").partition(":")
                if not separator:
                    raise ValueError(f"Malformed package index field in {index.name}: {name!r}")
                fields[name] = value.lstrip()
    if fields:
        yield fields


def match_archive(indexes, selected):
    locked = {}
    for pocket in POCKETS:
        for fields in package_records(indexes / f"{pocket}.Packages"):
            name = fields["Package"]
            if selected.get(name) != (fields["Architecture"], fields["Version"]):
                continue
            filename = PurePosixPath(fields["Filename"])
            digest = fields["SHA256"]
            if (not filename.parts or filename.parts[0] != "pool" or ".." in filename.parts
                    or not re.fullmatch(r"[0-9a-f]{64}", digest)):
                raise ValueError(f"Invalid archive path or SHA-256 for {name}")
            if name in locked:
                if locked[name]["sha256"] != digest or locked[name]["filename"] != str(filename):
                    raise ValueError(f"Conflicting archive metadata for {name}")
                locked[name]["published_pockets"].append(pocket)
                continue
            source, separator, source_revision = fields.get("Source", name).partition(" (")
            locked[name] = {
                "name": name, "architecture": fields["Architecture"], "version": fields["Version"],
                "source": source, "source_version": source_revision.removesuffix(")") if separator else fields["Version"],
                "published_pockets": [pocket], "filename": str(filename), "sha256": digest,
            }
    missing = selected.keys() - locked.keys()
    if missing:
        raise ValueError(f"Selected packages missing from authenticated indexes: {', '.join(sorted(missing))}")
    return [locked[name] for name in sorted(locked)]


def main(result, image):
    report = result / "report"
    packages = match_archive(result / "indexes", selected_packages(report))
    lock = {
        "base_image": image, "architecture": "amd64", "snapshot": SNAPSHOT,
        "security_review": "pending", "packages": packages,
    }
    (report / "candidate-lock.json").write_text(json.dumps(lock, indent=2) + "\n", encoding="utf-8")
    print(f"Matched {len(packages)} simulated environment packages to signed indexes. Security review remains pending.")


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2])
