"""Verify the public catalogue files via read-only HTTP and the Pages manifest.

    python scripts/smoke/downloads.py --output ../download-check.json

Uses only the Python standard library. No archive members are extracted.
"""
import argparse
from binascii import crc32
from hashlib import sha256
from http.client import HTTPConnection
from io import BytesIO
import json
from pathlib import Path
import re
import runpy
import struct
import sys
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from zipfile import ZipFile

if __name__ == "__main__":
    sys.dont_write_bytecode = True

# Independent expectations, not derived from the catalogue being tested.
DOWNLOADS = {
    "handbook": "handbook.pdf", "wallpaper": "wallpaper.zip",
    "slides": "slides.pptx", "posters": "posters.pptx", "calendar": "calendar.ics",
    "training": "training.xlsx", "scores": "scores.xlsx", "lab-notes": "lab-notes.docx",
    "wallpaper-2": "wallpaper-2.zip",
    "rules-card": "rules-card.pdf", "training-pro": "training-pro.xlsx",
    "wallpaper-3": "wallpaper-3.zip", "mark-8k": "hlgdw-black-8k.png",
}
MERCH = ("tee", "badge", "cap", "towel", "mat", "bottle",
         "pcb-ruler", "bib-pocket", "brass-bookmark")
TOOLS = ("split-board", "relay-plan", "meet-order", "pace-band", "lap-watch",
         "adc-steps", "uart-clock", "fixed-point", "fft-bins", "ai-budget", "ai-votes",
         "shot-list", "brief-pack", "time-block", "publish-check")
CITIES = ("hefei", "fuyang", "shanghai", "beijing", "guangzhou", "shenzhen",
          "hangzhou", "chengdu", "tokyo", "london", "berlin", "eugene")
LEGACY_PRODUCTS = (*DOWNLOADS, "workflows", *MERCH)
DOWNLOADS.update({key: key + ".zip" for key in TOOLS})
PRODUCTS = (*DOWNLOADS, "workflows", *MERCH, *("city-" + slug for slug in CITIES))
OFFICE = "application/vnd.openxmlformats-officedocument."
MIME = {
    ".zip": "application/zip", ".pdf": "application/pdf", ".ics": "text/calendar",
    ".pptx": OFFICE + "presentationml.presentation", ".xlsx": OFFICE + "spreadsheetml.sheet",
    ".docx": OFFICE + "wordprocessingml.document", ".webp": "image/webp", ".png": "image/png",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_archive(data, ext, tool=None):
    with ZipFile(BytesIO(data)) as archive:
        entries = archive.namelist()
        require(len(entries) == len(set(entries)), "duplicate archive member")
        require(archive.testzip() is None, "archive CRC mismatch")
        if tool:
            require(sorted(entries) == ["README.txt", "index.html"], "expected offline HTML and README only")
            html = archive.read("index.html").decode("utf-8-sig")
            readme = archive.read("README.txt").decode("utf-8-sig")
            require("index.html" in readme and "HLGDW" in readme, "missing offline instructions")
            for marker in ("<!doctype html>", "<title>", "<h1", "<script", 'id="demo"', 'id="export"', "</html>"):
                require(marker in html, "missing HTML marker " + marker)
            config = re.search(r"const config\s*=\s*(\{.*\});", html)
            require(config and json.loads(config[1]).get("id") == tool, "wrong offline tool ID")
            return {"tool": tool, "members": sorted(entries), "crc": "ok"}
        if ext == ".zip":
            sizes = []
            for entry in entries:
                if Path(entry).suffix.lower() not in {".jpg", ".jpeg"}:
                    continue
                image = archive.read(entry)
                require(image.startswith(b"\xff\xd8") and image.endswith(b"\xff\xd9"), "invalid JPEG " + entry)
                # SOF0 or SOF2 carries height and width before the compressed scan.
                frame = re.search(b"\xff[\xc0\xc2]..\x08(.{2})(.{2})", image, re.S)
                require(frame, "missing JPEG dimensions " + entry)
                size = "x".join(str(int.from_bytes(n, "big")) for n in reversed(frame.groups()))
                require(size in entry, "wrong size in filename " + entry)
                sizes.append(size)
            require(sorted(sizes) == ["1080x1920", "1440x3120", "2560x1440", "3840x2160"],
                    "missing phone or desktop size")
            return {"images": len(sizes), "sizes": sizes}

        primary = {".docx": "word/document.xml", ".pptx": "ppt/presentation.xml",
                   ".xlsx": "xl/workbook.xml"}[ext]
        for part in ("[Content_Types].xml", "_rels/.rels", primary):
            require(part in entries, "missing OOXML part " + part)
        counts = {"slides": 0, "sheets": 0, "charts": 0, "formulas": 0, "text": 0}
        for entry in entries:
            if not entry.endswith((".xml", ".rels")):
                continue
            root = ET.fromstring(archive.read(entry))
            if re.fullmatch(r"ppt/slides/slide\d+\.xml", entry):
                counts["slides"] += 1
            if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", entry):
                counts["sheets"] += 1
                counts["formulas"] += len(root.findall(".//{*}f"))
            if re.fullmatch(r"xl/charts/chart\d+\.xml", entry):
                counts["charts"] += 1
            if entry.startswith("ppt/slides/slide") or entry == "word/document.xml":
                counts["text"] += sum(bool(t.text) for t in root.findall(".//{*}t"))
        if ext == ".xlsx":
            # 工作簿至少要有工作表和可计算公式；图表按需存在（training-pro.xlsx 无图表）。
            for key in ("sheets", "formulas"):
                require(counts[key], "missing " + key)
        else:
            require(counts["text"], "expected editable content")
            if ext == ".pptx":
                require(counts["slides"] > 0, "missing slides")
        return {key: n for key, n in counts.items() if n}


def check_wallpaper(data):
    require(len(data) == 1078831 and data.startswith(b"\x89PNG\r\n\x1a\n"), "wrong 8K PNG size or signature")
    require(data[8:16] == b"\0\0\0\rIHDR", "missing PNG header")
    width, height = struct.unpack_from(">II", data, 16)
    require((width, height) == (7680, 4800), "wrong 8K wallpaper dimensions")
    offset, payload = 8, 0
    while offset < len(data):
        require(offset + 12 <= len(data), "incomplete PNG chunk")
        size, tag = struct.unpack_from(">I4s", data, offset)
        end = offset + size + 8
        require(end + 4 <= len(data), "truncated PNG chunk")
        require(crc32(data[offset + 4:end]) == int.from_bytes(data[end:end + 4], "big"), "PNG CRC mismatch")
        offset = end + 4
        if tag == b"IDAT":
            payload += size
        if tag == b"IEND":
            require(size == 0 and payload and offset == len(data), "invalid PNG payload or trailer")
            return {"width": width, "height": height}
    raise ValueError("missing PNG trailer")


def validate(data, ext, tool=None):
    require(0 < len(data) < 25 * 1024 * 1024, "invalid asset size")
    if ext == ".pdf":
        require(data.startswith(b"%PDF-") and b"%%EOF" in data[-1024:], "invalid PDF boundaries")
    elif ext == ".png":
        return check_wallpaper(data)
    elif ext == ".webp":
        require(data.startswith(b"RIFF") and data[8:12] == b"WEBP"
                and int.from_bytes(data[4:8], "little") + 8 == len(data), "incomplete WebP")
    elif ext == ".ics":
        lines = data.decode("utf-8-sig").replace("\r\n ", "").splitlines()
        require(lines[0] == "BEGIN:VCALENDAR" and lines[-1] == "END:VCALENDAR", "invalid calendar")
        require(lines.count("BEGIN:VEVENT") == lines.count("END:VEVENT") == 6, "expected six events")
        for field in ("UID:", "DTSTART;VALUE=DATE:", "DTEND;VALUE=DATE:", "SUMMARY:"):
            values = [line[len(field):] for line in lines if line.startswith(field)]
            require(len(values) == 6 and all(values), "invalid " + field)
            if field == "UID:":
                require(len(set(values)) == 6, "duplicate event UID")
        return {"events": 6}
    else:
        return check_archive(data, ext, tool)
    return {}


def check_all():
    if __package__:
        from .routes import ROOT, local_site
    else:
        from routes import ROOT, local_site

    paths = [f"downloads/{file}" for file in DOWNLOADS.values()]
    paths.extend(f"assets/product-{key}.webp" for key in LEGACY_PRODUCTS)
    paths.extend(f"assets/detail-{key}.webp" for key in MERCH)
    paths.extend(f"assets/preview-{key}-{index}.webp"
                 for key in DOWNLOADS if key not in (*TOOLS, "calendar", "mark-8k") for index in (1, 2))
    paths.extend(f"assets/store/{key}.webp" for key in (*LEGACY_PRODUCTS, *TOOLS) if key != "mark-8k")
    paths.extend(f"assets/cities/{slug}{suffix}.webp" for slug in CITIES for suffix in ("", "-sm", "-md"))
    paths.extend(f"assets/store/gallery-{Path(path).name}" for path in tuple(paths)
                 if path.startswith(("assets/detail-", "assets/preview-"))
                 and path not in ("assets/preview-slides-1.webp", "assets/preview-posters-1.webp"))
    paths.extend(["assets/bib-track.webp", "assets/bib-night.webp", "assets/store/labs-start.webp"])
    manifest = runpy.run_path(str(ROOT / "scripts/build-pages.py"))["manifest"](ROOT)
    results = []
    with local_site() as base:
        # Direct loopback only. Do not follow redirects or use environment proxies.
        host = urlsplit(base)
        for path in paths:
            connection = HTTPConnection(host.hostname, host.port, timeout=20)
            result = {"path": path}
            try:
                ext = Path(path).suffix
                require(manifest.get(path) == path, "missing or mismatched Pages file")
                connection.request("GET", "/" + path)
                response = connection.getresponse()
                require(response.status == 200, f"HTTP {response.status}")
                mime = response.getheader("Content-Type", "").split(";")[0].lower().strip()
                require(mime == MIME[ext], f"expected {MIME[ext]}, got {mime}")
                data = response.read()
                require(data == (ROOT / path).read_bytes(), "different content from source")
                result.update(bytes=len(data), mime=mime, sha256=sha256(data).hexdigest())
                key = Path(path).stem
                result.update(validate(data, ext, key if ext == ".zip" and key in TOOLS else None))
                result["passed"] = True
            except Exception as exc:
                result.update(passed=False, error=f"{type(exc).__name__}: {exc}")
                print(f"FAIL {path}: {exc}", file=sys.stderr)
            finally:
                connection.close()
            results.append(result)
    return {"passed": sum(row["passed"] for row in results), "total": len(paths), "files": results}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    report = check_all()
    print(f"{report['passed']}/{report['total']} assets passed", file=sys.stderr)
    if args.output:
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        print(json.dumps(report))
    raise SystemExit(int(report["passed"] != report["total"]))
