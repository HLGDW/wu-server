"""Bind the public Android download to the corresponding website snapshot."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
META = "downloads/android.json"
CERT = "f41d155dbe2f2bf4764aab6e95500d81c635eb6529a88e4a46f8288783c99f04"
CHUNK = 16 * 1024 * 1024
TEXT = {".css", ".js", ".txt", ".html", ".svg", ".xml", ".xsl", ".json"}


def digests(root, files):
    hashes = {}
    for key in sorted(files):
        path = root / files[key]
        data = path.read_bytes()
        if path.suffix in TEXT or path.name == "_headers":
            data = data.replace(b"\r\n", b"\n")
        hashes[key] = hashlib.sha256(data).hexdigest()
    return hashes


def site_digest(hashes):
    inputs = {k: v for k, v in hashes.items() if not k.startswith("downloads/") or k.endswith(".ics")}
    return hashlib.sha256(json.dumps(inputs, sort_keys=True, separators=(",", ":")).encode("ascii")).hexdigest()


def register(apk, tools, site):
    # Only new versions can be registered. A website edit cannot quietly
    # relabel the previous signed binary as a synchronized release.
    old = json.loads((ROOT / META).read_text(encoding="utf-8"))
    def tool(name, *args):
        exe = name + ((".bat" if name == "apksigner" else ".exe") if os.name == "nt" else "")
        return subprocess.check_output([str(tools / exe), *args, str(apk.resolve())],
                                       encoding="utf-8", errors="replace")
    cert = tool("apksigner", "verify", "--verbose", "--print-certs")
    if (set(re.findall(r"certificate SHA-256 digest: ([0-9a-f]+)", cert)) != {CERT}
            or "Number of signers: 1" not in cert or not all(
                re.search(r"Verified using v%d scheme .*: true" % i, cert) for i in (2, 3))):
        raise ValueError("Expected HLGDW X release certificate and v2/v3 signatures")
    info = tool("aapt2", "dump", "badging")
    match = re.search(r"package: name='dev\.pages\.hlgdw' versionCode='(\d+)' versionName='(\d+\.\d+\.\d+)'", info)
    if not match or "minSdkVersion:'26'" not in info:
        raise ValueError("Unexpected package identity or Android minimum")
    code, version = int(match[1]), match[2]
    if code <= old["versionCode"] or list(map(int, version.split("."))) <= list(map(int, old["version"].split("."))):
        raise ValueError("Increase both versionName and versionCode")
    if apk.name != f"HLGDW-X-{version}.apk" or not 0 < apk.stat().st_size <= 12 * CHUNK:
        raise ValueError("Unexpected release filename or size")
    with ZipFile(apk) as z:
        if z.read("assets/site-digest.txt").decode("ascii") != site:
            raise ValueError("Wrong website snapshot in APK. Rebuild before release.")
    meta = dict(version=version, versionCode=code, fileName=apk.name, packageName="dev.pages.hlgdw",
                minSdk=26, bytes=apk.stat().st_size, sha256=hashlib.sha256(apk.read_bytes()).hexdigest(),
                certificateSha256=CERT, siteSha256=site)
    (ROOT / META).write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("Registered", apk.name, meta["sha256"])


def package(pack, root, target, apk):
    files = pack["manifest"](root)
    meta = json.loads((root / META).read_text(encoding="utf-8"))
    if (not re.fullmatch(r"\d+\.\d+\.\d+", meta["version"]) or meta["versionCode"] < 1
            or meta["fileName"] != f'HLGDW-X-{meta["version"]}.apk' or meta["certificateSha256"] != CERT
            or meta["minSdk"] != 26 or meta["packageName"] != "dev.pages.hlgdw"):
        raise ValueError("Unexpected Android metadata")
    if site_digest(digests(root, files)) != meta["siteSha256"]:
        raise ValueError("Website changed. Build and register a matching signed APK before deploying.")
    if apk.name != meta["fileName"] or not 0 < apk.stat().st_size == meta["bytes"] <= 12 * CHUNK:
        raise ValueError("APK name or size does not match downloads/android.json")
    if hashlib.sha256(apk.read_bytes()).hexdigest() != meta["sha256"]:
        raise ValueError("APK SHA-256 mismatch")
    pack["build"](root, target)
    if site_digest(digests(target, {name:name for name in files})) != meta["siteSha256"]:
        raise ValueError("Website changed during packaging")
    redirect = root / "pages/_redirects"
    if redirect.resolve() != redirect.absolute() or redirect.read_text(encoding="utf-8").splitlines() != [
            "/download /#/download 302", "/download/ /#/download 302"]:
        raise ValueError("Unexpected download redirects")
    (target / "_redirects").write_bytes(redirect.read_bytes())
    files["_redirects"] = "pages/_redirects"
    checksum = hashlib.sha256()
    with apk.open("rb") as source:
        for n in range((meta["bytes"] + CHUNK - 1) // CHUNK):
            name = f'downloads/android-{meta["sha256"]}-{n}.bin'
            with (target / name).open("xb") as part:
                part.write(source.read(CHUNK))
            checksum.update((target / name).read_bytes())
            files[name] = name
    if checksum.hexdigest() != meta["sha256"]:
        raise ValueError("Reassembled APK differs")
    pack["verify"](target.resolve(), files)
    print("Android", meta["version"], meta["bytes"], meta["sha256"])
    return len(files)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("snapshot").add_argument("folder", type=Path)
    new = sub.add_parser("register")
    new.add_argument("apk", type=Path)
    new.add_argument("--tools", type=Path, required=True)
    args = parser.parse_args()
    pack = runpy.run_path(str(ROOT / "scripts/build-pages.py"))
    if args.command == "snapshot":
        target = args.folder / "work/release"
        pack["build"](ROOT, target)
        hashes = digests(target, {name:name for name in pack["manifest"](ROOT)})
        out = args.folder / "qa/release-manifest.json"
        out.parent.mkdir(exist_ok=True, parents=True)
        with out.open("x", encoding="utf-8") as f:
            json.dump(hashes, f, indent=2)
        print("Snapshot", site_digest(hashes))
    else:
        register(args.apk, args.tools, site_digest(digests(ROOT, pack["manifest"](ROOT))))


if __name__ == "__main__":
    main()
