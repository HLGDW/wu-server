"""Build a clean Cloudflare Pages directory from the server's public routes."""
import argparse
import ast
from pathlib import Path, PurePosixPath
import re
import shutil


ROOT = Path(__file__).resolve().parents[1]
FIXED = {
    "index.html": "index.html",
    "site-data.json": "site-data.json",
    "_worker.js": "pages/_worker.js",
    "_routes.json": "pages/_routes.json",
    "_headers": "pages/_headers",
}
# Only public asset locations. A server config change must never publish tooling
# or runtime records such as contacts.json, poll.json or discussions-live.json.
PUBLIC = re.compile(
    r"(?:(?:assets/(?:(?:cities|store)/)?)?[A-Za-z0-9][\w.-]*\.(?:jpg|jpeg|png|svg|webp|ico)"
    r"|js/v2/(?:(?:motion|signal|edition)/)?[a-z][a-z0-9-]*\.js|css/v2/[a-z][a-z0-9-]*\.css"
    r"|js/x/[a-z][a-z0-9-]*\.js|css/x/[a-z][a-z0-9-]*\.css"
    r"|data/x/(?:signal/(?:companies|models|people|concepts|links|calendar)|rankings/history"
    r"|traces/(?:index|paris|deepseek)|track/discussions|goods/catalogue)\.json"
    r"|data/v2/daily/(?:latest|index|\d{4}-\d{2}-\d{2})\.json|data/v2/posters/posters\.json"
    r"|assets/v2/posters/prints/[a-z0-9-]+-(?:wide|tall)\.png|share/v2/today-\d{4}-\d{2}-\d{2}\.html"
    r"|assets/anton-latin\.woff2|offline\.js|share/[a-z0-9][a-z0-9-]*\.html"
    r"|downloads/[a-z][a-z0-9-]*\.(?:zip|pdf|xlsx|docx|pptx|ics)"
    r"|downloads/hlgdw-black-8k\.png|downloads/android\.json"
    r"|data/[A-Za-z0-9][\w.-]*\.json|model-notes\.json"
    r"|js/(?:(?:pages|data|race|city|studio|real-test|space|arena|lab|world|press|my)/)?[A-Za-z0-9][\w.-]*\.js|css/[A-Za-z0-9][\w.-]*\.css"
    r"|[A-Za-z0-9][\w.-]*\.(?:html|txt|xml|xsl|css))"
)


def manifest(root):
    """Read STATIC_FILES without importing or running the backend."""
    tree = ast.parse((root / "server.py").read_text(encoding="utf-8-sig"))
    nodes = [item.value for item in tree.body if isinstance(item, ast.Assign)
             and any(isinstance(t, ast.Name) and t.id == "STATIC_FILES" for t in item.targets)]
    if len(nodes) != 1 or not isinstance(nodes[0], ast.Dict) or not nodes[0].keys:
        raise ValueError("Expected one nonempty STATIC_FILES dictionary in server.py")
    files = dict(FIXED)
    seen = {path.casefold() for path in files}
    for key, value in zip(nodes[0].keys, nodes[0].values):
        route, entry = ast.literal_eval(key), ast.literal_eval(value)
        if (not isinstance(route, str) or not route.startswith("/")
                or not PUBLIC.fullmatch(route[1:]) or not isinstance(entry, tuple)
                or len(entry) != 2 or not isinstance(entry[0], str)
                or not PUBLIC.fullmatch(entry[0])):
            raise ValueError(f"Unexpected STATIC_FILES entry for {route!r}")
        name = route[1:]
        if name.casefold() in seen:
            raise ValueError(f"Duplicate Pages path: {name}")
        seen.add(name.casefold())
        files[name] = entry[0]
    return files


def directories(files):
    """Include every parent of a public URL, using forward slashes on Windows."""
    return {parent.as_posix() for name in files for parent in PurePosixPath(name).parents
            if parent.parts}


def verify(target, files):
    expected = set(files) | directories(files)
    actual = {path.relative_to(target).as_posix() for path in target.rglob("*")}
    if actual != expected:
        raise ValueError(f"Missing: {sorted(expected - actual)}, extra: {sorted(actual - expected)}")
    for name in files:
        path = target / name
        if not path.is_file() or path.resolve() != path.absolute():
            raise ValueError(f"Invalid output file: {name}")


def build(root, target):
    root = root.resolve()
    files = manifest(root)
    for name in files.values():
        path = root / name
        if not path.is_file() or path.resolve() != path:
            raise ValueError(f"Missing or linked input: {name}")
    if target.is_symlink() or (target.exists() and (not target.is_dir() or any(target.iterdir()))):
        raise ValueError(f"Expected an empty destination directory: {target}")
    target.mkdir(parents=True, exist_ok=True)
    target = target.resolve()
    for folder in sorted(directories(files)):
        (target / folder).mkdir()
    for name, source in files.items():
        with (root / source).open("rb") as src, (target / name).open("xb") as dst:
            shutil.copyfileobj(src, dst)
    verify(target, files)
    return len(files)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", type=Path, help="new or empty output directory")
    parser.add_argument("--apk", type=Path, required=True, help="original signed Android release")
    args = parser.parse_args()
    try:
        from android_release import package
        count = package(globals(), ROOT, args.target, args.apk)
    except (OSError, ValueError, SyntaxError) as exc:
        parser.error(str(exc))
    print(f"Verified {count} files in {args.target.resolve()}")


if __name__ == "__main__":
    main()
