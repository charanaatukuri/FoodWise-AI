"""Inventory the proposed OCR build tools without installing or compiling anything."""

import os
from functools import cache
from pathlib import Path
import platform
import re
import shutil
import subprocess

import apt_pkg


SECURITY_FLOORS = {
    "glibc": ("2.39-0ubuntu8.13", "USN-9730-1"),
    "gcc-13": ("13.3.0-6ubuntu2~24.04.2", "USN-9787-1"),
    "gcc-14": ("14.2.0-4ubuntu2~24.04.2", "USN-9787-1"),
}

TOOLS = (
    "/usr/bin/gcc-13", "/usr/bin/g++-13", "/usr/bin/as", "/usr/bin/ld.bfd",
    "/usr/bin/ar", "/usr/bin/ranlib", "/usr/bin/readelf", "/usr/bin/make",
    "/usr/bin/git", "/usr/bin/curl", "/usr/bin/bash", "/usr/bin/python3",
    "/usr/bin/sha256sum", "/usr/bin/install", "/usr/bin/mktemp", "/usr/bin/sort",
    "/usr/bin/find", "/usr/bin/grep", "/usr/bin/awk", "/usr/bin/sed",
)


def output(*command):
    return subprocess.check_output(
        command, text=True, timeout=10, env={**os.environ, "LC_ALL": "C", "LANGUAGE": "C"}
    ).strip()


def parse_package_owners(records, path):
    owners = set()
    for line in records.splitlines():
        label, separator, listed_path = line.partition(": ")
        if not separator or not listed_path.startswith("/"):
            raise RuntimeError(f"Malformed dpkg-query ownership record: {line!r}")
        if re.fullmatch(r"(?:local diversion|diversion by \S+) (?:from|to)", label):
            continue
        packages = [field.strip() for field in label.split(",")]
        if not all(re.fullmatch(r"[a-z0-9][a-z0-9+.-]+(?::[a-z0-9][a-z0-9-]*)?", p) for p in packages):
            raise RuntimeError(f"Malformed dpkg-query package owner: {label!r}")
        if listed_path == path:
            owners.update(packages)
    return owners


@cache
def package_owners(path):
    resolved = path.resolve(strict=True)
    # On usrmerged Ubuntu, dpkg may retain a pre-merge /lib path.
    aliases = [str(path), str(resolved), str(resolved).removeprefix("/usr")]
    owners = set()
    for alias in dict.fromkeys(aliases):
        result = subprocess.run(
            ["dpkg-query", "-S", "--", alias], capture_output=True, text=True, timeout=10,
            env={**os.environ, "LC_ALL": "C", "LANGUAGE": "C"},
        )
        if result.returncode == 0:
            owners.update(parse_package_owners(result.stdout, alias))
        elif result.returncode != 1 or result.stdout or not result.stderr.startswith(
            "dpkg-query: no path found matching pattern"
        ):
            raise RuntimeError(f"dpkg-query ownership lookup failed for {alias}: {result.stderr.strip()}")
    return tuple(sorted(owners))


def installed_closure(cache, roots):
    pending = []
    for name in sorted(roots):
        if name not in cache or cache[name].current_ver is None:
            raise RuntimeError(f"Required package {name} is missing from the installed APT database")
        pending.append(cache[name].current_ver)
    closure = {}
    while pending:
        version = pending.pop()
        key = (version.parent_pkg.name, version.arch)
        if key in closure:
            continue
        closure[key] = version
        for kind in ("Pre-Depends", "Depends"):
            for alternatives in version.depends_list.get(kind, ()):
                installed = [target for dependency in alternatives
                             for target in dependency.all_targets()
                             if target == target.parent_pkg.current_ver]
                if not installed:
                    raise RuntimeError(f"Unresolved {kind} for {key}: {alternatives}")
                pending.extend(installed)
    return closure


def require_noble_amd64():
    release = platform.freedesktop_os_release()
    if (os.environ.get("RUNNER_ARCH") != "X64" or release.get("ID") != "ubuntu" or
            release.get("VERSION_CODENAME") != "noble" or
            output("dpkg", "--print-architecture") != "amd64"):
        raise RuntimeError("Expected the Ubuntu 24.04 amd64 runner")


def installed_revisions(records):
    revisions = {}
    for line in records.splitlines():
        if not line.startswith("installed\t"):
            continue
        _, name, arch, binary_version, source, source_version = line.split("\t")
        if not all((name, arch, binary_version, source, source_version)):
            raise RuntimeError(f"Incomplete dpkg metadata for {name}:{arch}")
        revisions[name, arch] = binary_version, source, source_version
    return revisions


def meets_security_floor(source, revision):
    floor, _ = SECURITY_FLOORS[source]
    return apt_pkg.version_compare(revision, floor) >= 0


def main():
    require_noble_amd64()
    print(f"Runner image: {os.environ.get('ImageVersion', 'unknown')}")
    cmake = shutil.which("cmake")
    if not cmake:
        raise RuntimeError("CMake is missing")

    tools = [Path(path) for path in (*TOOLS, cmake)]
    tools.append(Path(output("/usr/bin/git", "--exec-path")) / "git-remote-https")
    for driver, helpers in (("/usr/bin/gcc-13", ("cc1", "collect2", "lto-wrapper")),
                            ("/usr/bin/g++-13", ("cc1plus",))):
        tools.extend(Path(output(driver, f"-print-prog-name={helper}")) for helper in helpers)

    for executable in ("/usr/bin/gcc-13", "/usr/bin/g++-13", "/usr/bin/ld.bfd", cmake):
        print(f"{executable}: {output(executable, '--version').splitlines()[0]}")
    print(output("getconf", "GNU_LIBC_VERSION"))

    roots = {"libc6:amd64", "libc6-dev:amd64", "libc-bin:amd64", "libgcc-s1:amd64",
             "libstdc++6:amd64", "libstdc++-13-dev:amd64", "linux-libc-dev:amd64",
             "binutils", "ca-certificates", "python3-apt"}
    gaps = set()
    print("\nTool paths and existing dynamic libraries:")
    for tool in tools:
        resolved = tool.resolve(strict=True)
        print(f"{tool} -> {resolved}")
        owners = package_owners(tool)
        if owners:
            roots.update(owners)
        else:
            gaps.add(f"Non-dpkg tool: {resolved}. Verify publisher and bundled components.")
        with resolved.open("rb") as executable_file:
            if executable_file.read(4) != b"\x7fELF":
                raise RuntimeError(f"Tool resolved to a non-ELF executable: {resolved}")
        # Only inspect runner-provided tools. This preflight never obtains or loads OCR binaries.
        elf = output("/usr/bin/readelf", "-l", str(resolved))
        if "Requesting program interpreter:" not in elf:
            gaps.add(f"No dynamic interpreter for {resolved}. Review statically linked components.")
            continue
        libraries = output("/usr/bin/ldd", str(resolved))
        if "not found" in libraries:
            raise RuntimeError(f"Missing dynamic library for {resolved}: {libraries}")
        for line in libraries.splitlines():
            match = re.search(r"(?:=>\s+|^\s*)(/\S+)\s+\(0x", line)
            if not match:
                if not line.strip().startswith("linux-vdso.so."):
                    raise RuntimeError(f"Unexpected loader entry for {resolved}: {line}")
                continue
            path = Path(match[1])
            owners = package_owners(path)
            print(f"  {path} ({', '.join(owners) or 'owner unknown'})")
            if owners:
                roots.update(owners)
            else:
                gaps.add(f"Unmapped dynamic library: {path}")

    apt_pkg.init()
    apt_pkg.config.set("Dir::Cache::pkgcache", "")
    apt_pkg.config.set("Dir::Cache::srcpkgcache", "")
    cache = apt_pkg.Cache(None)
    closure = installed_closure(cache, roots)
    revisions = installed_revisions(output(
        "dpkg-query", "-W", "-f=${db:Status-Status}\t${Package}\t${Architecture}\t"
        "${Version}\t${source:Package}\t${source:Version}\n"
    ))
    print("\nBinary package\tRevision\tSource package\tSource revision")
    outdated = []
    for (name, arch), version in sorted(closure.items()):
        if (name, arch) not in revisions:
            raise RuntimeError(f"Installed APT package {name}:{arch} is absent from dpkg inventory")
        binary_version, source, source_version = revisions[name, arch]
        if binary_version != version.ver_str:
            raise RuntimeError(f"APT and dpkg revisions differ for {name}:{arch}")
        print(f"{name}:{arch}\t{binary_version}\t{source}\t{source_version}")
        if source in SECURITY_FLOORS:
            floor, notice = SECURITY_FLOORS[source]
            passed = meets_security_floor(source, source_version)
            print(f"  {'PASS' if passed else 'BELOW FIX'} {notice}: require {floor} or newer")
            if not passed:
                outdated.append(f"{name}:{arch}")

    for gap in sorted(gaps):
        print(f"REVIEW: {gap}")
    print("Full security approval requires review of all recorded sources and any bundled components.")
    if outdated:
        print("\nCandidate binary revisions from the runner's existing APT indexes:")
        print(output("apt-cache", "policy", *outdated))
        raise SystemExit("One or more installed revisions are below a verified Ubuntu security fix")


if __name__ == "__main__":
    main()
