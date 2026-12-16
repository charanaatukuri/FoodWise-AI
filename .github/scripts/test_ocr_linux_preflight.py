"""Exercise the preflight checks without running the runner inventory."""

import runpy
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import apt_pkg


CHECKS = runpy.run_path(str(Path(__file__).with_name("ocr-linux-preflight.py")))


class PreflightTests(unittest.TestCase):
    def test_dpkg_diversions_are_not_package_owners(self):
        parse = CHECKS["parse_package_owners"]
        loader = "/lib64/ld-linux-x86-64.so.2"
        records = (f"diversion by libc6 from: {loader}\n"
                   f"diversion by libc6 to: {loader}.distrib\n"
                   f"local diversion from: {loader}\n"
                   f"local diversion to: {loader}.local\n")
        self.assertEqual(parse(records, loader), set())
        self.assertEqual(parse(records + f"libc6:amd64: {loader}\n", loader), {"libc6:amd64"})

    def test_dpkg_multiarch_and_multiple_owners(self):
        parse = CHECKS["parse_package_owners"]
        path = "/usr/share/example"
        records = (f"libc6:amd64, libc6:i386: {path}\n"
                   f"libc-bin: {path}\n"
                   f"unrelated: {path}/child\n")
        self.assertEqual(parse(records, path), {"libc6:amd64", "libc6:i386", "libc-bin"})

    def test_dpkg_malformed_ownership_records_fail(self):
        parse = CHECKS["parse_package_owners"]
        for record in ("no delimiter", "foo: relative/path", "foo,: /usr/bin/foo",
                       "foo:amd64:extra: /usr/bin/foo", "diversion by libc6 maybe: /usr/bin/foo"):
            with self.subTest(record=record), self.assertRaisesRegex(RuntimeError, "Malformed dpkg-query"):
                parse(record, "/usr/bin/foo")

    def test_dpkg_usrmerge_alias_after_diversion(self):
        check = CHECKS["package_owners"]
        original = "/lib64/ld-linux-x86-64.so.2"
        resolved = "/usr/lib/x86_64-linux-gnu/ld-linux-x86-64.so.2"
        responses = [
            SimpleNamespace(returncode=0, stdout=f"diversion by libc6 from: {original}\n"),
            SimpleNamespace(returncode=1, stdout="", stderr="dpkg-query: no path found matching pattern"),
            SimpleNamespace(returncode=0, stdout=f"libc6:amd64: {resolved[4:]}\n"),
        ]
        class LoaderPath:
            def __str__(self):
                return original

            def resolve(self, *, strict):
                return resolved

        with patch("subprocess.run", side_effect=responses) as run:
            self.assertEqual(check(LoaderPath()), ("libc6:amd64",))
        self.assertEqual([call.args[0][-1] for call in run.call_args_list], [original, resolved, resolved[4:]])

    def test_runner_os_gate(self):
        check = CHECKS["require_noble_amd64"]
        noble = {"ID": "ubuntu", "VERSION_CODENAME": "noble"}
        cases = ((noble, "X64", "amd64", True), (noble, "ARM64", "arm64", False),
                 (noble, "X64", "arm64", False), ({**noble, "ID": "debian"}, "X64", "amd64", False),
                 ({**noble, "VERSION_CODENAME": "jammy"}, "X64", "amd64", False))
        for release, runner, architecture, accepted in cases:
            with self.subTest(release=release, runner=runner, architecture=architecture):
                with (patch.dict("os.environ", {"RUNNER_ARCH": runner}),
                      patch("platform.freedesktop_os_release", return_value=release),
                      patch.dict(check.__globals__, {"output": lambda *_: architecture})):
                    if accepted:
                        check()
                    else:
                        with self.assertRaisesRegex(RuntimeError, "Ubuntu 24.04 amd64"):
                            check()

    def test_dpkg_binary_and_source_revisions(self):
        records = ("installed\tlibstdc++6\tamd64\t14.2.0-4ubuntu2~24.04.2+b1\t"
                   "gcc-14\t14.2.0-4ubuntu2~24.04.2\n"
                   "config-files\tremoved\tamd64\t1\tremoved\t1\n")
        self.assertEqual(CHECKS["installed_revisions"](records), {
            ("libstdc++6", "amd64"): ("14.2.0-4ubuntu2~24.04.2+b1", "gcc-14", "14.2.0-4ubuntu2~24.04.2")
        })
        with self.assertRaisesRegex(RuntimeError, "Incomplete dpkg metadata"):
            CHECKS["installed_revisions"]("installed\tlibc6\tamd64\t2.39\tglibc\t")

    def test_ubuntu_revision_ordering(self):
        apt_pkg.init()
        meets_floor = CHECKS["meets_security_floor"]
        self.assertFalse(meets_floor("glibc", "2.39-0ubuntu8.12"))
        self.assertTrue(meets_floor("glibc", "2.39-0ubuntu8.13"))
        self.assertTrue(meets_floor("glibc", "2.39-0ubuntu8.14"))
        self.assertFalse(meets_floor("gcc-13", "13.3.0-6ubuntu2~24.04.2~test1"))
        self.assertTrue(meets_floor("gcc-14", "14.2.0-4ubuntu2~24.04.10"))

    def test_installed_predependency_provider(self):
        provider = SimpleNamespace(name="provider")
        target = SimpleNamespace(parent_pkg=provider, arch="amd64", depends_list={})
        provider.current_ver = target
        root = SimpleNamespace(name="root")
        root.current_ver = SimpleNamespace(parent_pkg=root, arch="amd64", depends_list={
            "Pre-Depends": [[SimpleNamespace(all_targets=lambda: [target])]],
        })
        closure = CHECKS["installed_closure"]({"root": root}, {"root"})
        self.assertEqual(set(closure), {("root", "amd64"), ("provider", "amd64")})

    def test_runner_package_apis(self):
        apt_pkg.init()
        apt_pkg.config.set("Dir::Cache::pkgcache", "")
        apt_pkg.config.set("Dir::Cache::srcpkgcache", "")
        cache = apt_pkg.Cache(None)
        closure = CHECKS["installed_closure"](cache, {"libc6:amd64", "ca-certificates"})
        records = CHECKS["output"](
            "dpkg-query", "-W", "-f=${db:Status-Status}\t${Package}\t${Architecture}\t"
            "${Version}\t${source:Package}\t${source:Version}\n"
        )
        revisions = CHECKS["installed_revisions"](records)
        for key, version in closure.items():
            self.assertEqual(revisions[key][0], version.ver_str)
        self.assertEqual(revisions["libc6", "amd64"][1], "glibc")
