"""Register approved V2 assets only. Never publish a directory or change API code."""
import importlib.util
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("build_pages", root / "scripts/build-pages.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)

mime = {".js": "text/javascript", ".css": "text/css", ".json": "application/json",
        ".html": "text/html", ".png": "image/png"}
entries = []
for prefix in ("js/v2", "css/v2", "data/v2", "share/v2", "assets/v2"):
    for path in (root / prefix).rglob("*"):
        if path.is_dir():
            continue
        name = path.relative_to(root).as_posix()
        if not build.PUBLIC.fullmatch(name) or path.resolve() != path:
            raise ValueError("Unexpected V2 file " + name)
        kind = mime[path.suffix] + ("" if path.suffix == ".png" else "; charset=utf-8")
        entries.append(f'    "/{name}": ("{name}", "{kind}"),')

server = root / "server.py"
src = server.read_text(encoding="utf-8")
head, after = src.split("STATIC_FILES = {\n", 1)
files, tail = after.split("\n}", 1)
files = re.sub(r"    # BEGIN CURRENT\n.*?    # END CURRENT\n?", "", files, flags=re.S)
block = "\n".join(["    # BEGIN CURRENT", *sorted(entries), "    # END CURRENT"])
new = head + "STATIC_FILES = {\n" + block + "\n" + files + "\n}" + tail
if new != src:
    server.write_text(new, encoding="utf-8", newline="\n")
build.manifest(root)
print(f"V2 static entries: {len(entries)}")
