#!/usr/bin/env python3
"""每周更新 AI 大模型 Top 20：LMArena 官方 HF 数据集 -> data/llm-top20.json
失败时不覆盖旧文件。保留已有模型的中文简评。"""
import json, urllib.request, pathlib, datetime, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "llm-top20.json"
URL = ("https://datasets-server.huggingface.co/rows?dataset=lmarena-ai/leaderboard-dataset"
       "&config=text_style_control&split=latest&offset=0&length=20")
PROVIDERS = {"openai":("OpenAI","海外","https://openai.com"),"google":("Google","海外","https://deepmind.google"),
 "anthropic":("Anthropic","海外","https://www.anthropic.com"),"meta":("Meta","海外","https://www.meta.com"),
 "xiaomi":("小米 MiMo","国产","https://www.mi.com"),"alibaba":("阿里通义","国产","https://tongyi.aliyun.com"),
 "deepseek":("DeepSeek","国产","https://www.deepseek.com"),"xai":("xAI","海外","https://x.ai")}
def fetch():
    req = urllib.request.Request(URL, headers={"User-Agent":"HLGDW-ranking-updater"})
    with urllib.request.urlopen(req, timeout=60) as r:
        rows = json.load(r)["rows"]
    models = [x["row"] for x in rows if x["row"].get("category") == "overall"][:20]
    assert len(models) == 20 and all(isinstance(m["rating"], (int, float)) for m in models)
    return models
def main():
    old = {}
    if OUT.exists():
        try: _d=json.loads(OUT.read_text()); old = {m["name"]: m for m in _d.get("boards",{}).get("arena",{}).get("models", _d.get("models",[]))}
        except Exception: pass
    try: raw = fetch()
    except Exception as e:
        print(f"fetch failed, keep existing file: {e}"); return 0
    today = datetime.date.today()
    models = []
    for i, m in enumerate(raw, 1):
        prov, region, url = PROVIDERS.get(m["organization"], (m["organization"].title(), "海外", ""))
        prev = old.get(m["model_name"], {}).get("rank")
        models.append({
            "rank": i, "previousRank": prev,
            "delta": (prev - i) if prev else None,
            "name": m["model_name"], "provider": prov, "region": region,
            "license": "开源" if m["license"] != "Proprietary" else "闭源",
            "score": round(m["rating"], 1), "contextWindow": old.get(m["model_name"], {}).get("contextWindow", "—"),
            "tags": old.get(m["model_name"], {}).get("tags", ["综合旗舰"]),
            "note": old.get(m["model_name"], {}).get("note", "Arena 人类偏好投票综合排名靠前，值得实测。"),
            "officialUrl": url})
    # AA 榜无公开 API，保留人工核实数据；Arena 榜每周自动抓官方数据集
    prev_data = {}
    if OUT.exists():
        try: prev_data = json.loads(OUT.read_text())
        except Exception: pass
    boards = prev_data.get("boards", {})
    boards["arena"] = {"sourceName": "LMArena Leaderboard (Text, Style-Controlled)",
                       "sourceUrl": "https://arena.ai/leaderboard/chat/text", "models": models}
    data = {"updatedAt": today.isoformat(),
            "weekLabel": f"{today.year}年第{today.isocalendar()[1]}周",
            "updateCadence": "每周一自动更新", "boards": boards}
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {OUT} top1={models[0]['name']} {models[0]['score']}")
    return 0
if __name__ == "__main__":
    sys.exit(main())
