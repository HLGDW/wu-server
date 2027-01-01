"""Register public CURRENT and X assets in STATIC_FILES. --check never writes."""
import argparse
import importlib.util
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("build_pages", root / "scripts/build-pages.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true", help="fail when STATIC_FILES is stale")
args = parser.parse_args()
mime = {".js": "text/javascript", ".css": "text/css", ".json": "application/json",
        ".html": "text/html", ".png": "image/png", ".jpg": "image/jpeg"}
entries = []
folders = ("js/v2", "css/v2", "data/v2", "share/v2", "assets/v2", "js/x", "css/x", "data/x")
files = [path for prefix in folders for path in (root / prefix).rglob("*") if not path.is_dir()]
files.extend([root / "share/trace.html", root / "assets/share-trace.jpg"])
files.extend((root / "share").glob("trace-*.html"))
files.extend((root / "assets").glob("share-trace-*.jpg"))
for path in files:
    name = path.relative_to(root).as_posix()
    if not build.PUBLIC.fullmatch(name) or path.resolve() != path or not path.is_file():
        raise ValueError("Unexpected public file " + name)
    kind = mime[path.suffix] + ("" if path.suffix in (".png", ".jpg") else "; charset=utf-8")
    entries.append(f'    "/{name}": ("{name}", "{kind}"),')

server = root / "server.py"
src = server.read_text(encoding="utf-8")
head, after = src.split("STATIC_FILES = {\n", 1)
files, tail = after.split("\n}", 1)
files = re.sub(r"    # BEGIN CURRENT\n.*?    # END CURRENT\n?", "", files, flags=re.S)
block = "\n".join(["    # BEGIN CURRENT", *sorted(entries), "    # END CURRENT"])
new = head + "STATIC_FILES = {\n" + block + "\n" + files + "\n}" + tail
if new != src:
    if args.check:
        raise SystemExit("Refresh STATIC_FILES with python -B scripts/v2/sync-static.py")
    server.write_text(new, encoding="utf-8", newline="\n")
build.manifest(root)
print(f"CURRENT + X static entries: {len(entries)}")
