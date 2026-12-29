#!/usr/bin/env python3
"""每周更新 AI 大模型 Top 20：LMArena 官方 HF 数据集 -> data/llm-top20.json
失败时不覆盖旧文件。保留已有模型的中文简评。"""
import datetime
import json
import math
import pathlib
import sys
import tempfile
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "llm-top20.json"
URL = ("https://datasets-server.huggingface.co/rows?dataset=lmarena-ai/leaderboard-dataset"
       "&config=text_style_control&split=latest&offset=0&length=20")
PROVIDERS = {"openai":("OpenAI","海外","https://openai.com"),"google":("Google","海外","https://deepmind.google"),
 "anthropic":("Anthropic","海外","https://www.anthropic.com"),"meta":("Meta","海外","https://www.meta.com"),
 "xiaomi":("小米 MiMo","国产","https://www.mi.com"),"alibaba":("阿里通义","国产","https://tongyi.aliyun.com"),
 "deepseek":("DeepSeek","国产","https://www.deepseek.com"),"xai":("xAI","海外","https://x.ai")}


def license_label(value):
    """只把明确的许可证归入页面筛选，其他值保留数据源原文。"""
    value = value.strip()
    key = value.casefold()
    if key == "proprietary":
        return "闭源"
    if key in {"apache-2.0", "apache 2.0", "mit", "bsd-2-clause", "bsd-3-clause"}:
        return "开源"
    return value


def validate(models, *, incoming=False):
    if not isinstance(models, list) or len(models) != 20:
        raise ValueError("expected 20 models")
    fields = ("model_name", "organization", "license") if incoming else ("name", "provider", "license")
    names = set()
    last_score = math.inf
    for rank, model in enumerate(models, 1):
        if not all(isinstance(model[key], str) and model[key].strip() for key in fields):
            raise ValueError(f"missing model details at rank {rank}")
        name = model[fields[0]].strip().casefold()
        score = model["rating" if incoming else "score"]
        if (name in names or type(score) not in (int, float)
                or not math.isfinite(score) or not 0 < score <= last_score):
            raise ValueError(f"duplicate name or invalid score at rank {rank}")
        if not incoming and (type(model["rank"]) is not int or model["rank"] != rank
                             or not isinstance(model["tags"], list)):
            raise ValueError(f"invalid saved model at rank {rank}")
        names.add(name)
        last_score = score


def fetch():
    req = urllib.request.Request(URL, headers={"User-Agent":"HLGDW-ranking-updater"})
    with urllib.request.urlopen(req, timeout=60) as r:
        rows = json.load(r)["rows"]
    return [x["row"] for x in rows if x["row"].get("category") == "overall"]


def update(data):
    boards = data["boards"]
    for key in ("aa", "arena"):
        board = boards[key]
        if not all(isinstance(board[k], str) and board[k].strip() for k in ("sourceName", "sourceUrl")):
            raise ValueError(f"missing source for {key}")
        validate(board["models"])
    old = {m["name"]: m for m in boards["arena"]["models"]}
    raw = fetch()
    validate(raw, incoming=True)
    models = []
    for i, m in enumerate(raw, 1):
        name = m["model_name"].strip()
        previous = old.get(name, {})
        prev = previous.get("rank")
        org = m["organization"].strip()
        prov, region, url = PROVIDERS.get(org.casefold(), (org, "—", ""))
        models.append({
            **previous,
            "rank": i, "previousRank": prev,
            "delta": (prev - i) if prev else None,
            "name": name, "provider": previous.get("provider", prov),
            "region": previous.get("region", region),
            "license": license_label(m["license"]),
            "score": round(m["rating"], 1), "contextWindow": previous.get("contextWindow", "—"),
            "tags": previous.get("tags", []), "note": previous.get("note", "—"),
            "officialUrl": previous.get("officialUrl", url)})
    # 仅更新 Arena 和日期，保留人工核实的 AA 榜及其他元数据。
    validate(models)
    boards["arena"]["models"] = models
    today = datetime.date.today()
    data["updatedAt"] = today.isoformat()
    week = today.isocalendar()
    data["weekLabel"] = f"{week.year}年第{week.week}周"


def main():
    staged = None
    try:
        data = json.loads(OUT.read_text(encoding="utf-8"))
        update(data)
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=OUT.parent, delete=False) as file:
            staged = pathlib.Path(file.name)
            json.dump(data, file, ensure_ascii=False, indent=2, allow_nan=False)
        staged.replace(OUT)
    except Exception as e:
        print(f"ranking update failed, keeping existing file: {e}", file=sys.stderr)
        return 1
    finally:
        if staged is not None:
            staged.unlink(missing_ok=True)
    print("Updated Arena Top 20")
    return 0


if __name__ == "__main__":
    sys.exit(main())
