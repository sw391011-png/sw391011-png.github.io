"""Build compact rank snapshots from committed, dated shop tabs. Run from any cwd after git fetch."""
import datetime as dt
import json
import re
import subprocess
from pathlib import Path

site = Path(__file__).resolve().parents[1]
repo = site.parent
def git(*args):
    return subprocess.check_output(("git", "-C", str(repo), *args), text=True)

index = json.loads((site / "data/index.json").read_text())
cutoff = dt.date.fromisoformat(index["updatedAt"][:10]) - dt.timedelta(days=59)
for mall in index["malls"]:
    key = mall["key"]
    if not re.fullmatch(r"[a-z0-9_-]+", key):
        raise ValueError("Unexpected mall key")
    file = f"daiso/data/{key}.json"
    history = {}
    for rev in git("log", "--since=65 days ago", "--format=%H", "HEAD", "--", file).split():
        data = json.loads(git("show", f"{rev}:{file}"))
        meta = data.get("meta", {})
        stamp = meta.get("updatedAt", "")
        try:
            day = dt.date.fromisoformat(stamp[:10])
        except ValueError:
            continue
        if day < cutoff:
            continue
        for tab, entry in data.get("tabs", {}).items():
            ranks = {str(i["id"]): i["rank"] for i in entry.get("items", [])
                     if type(i.get("rank")) is int and i["rank"] > 0}
            if not ranks or len(ranks) != len(entry.get("items", [])):
                continue
            basis = entry.get("basis") or meta.get("basis")
            source = entry.get("sourceUrl") or meta.get("sourceUrl")
            if not basis or not source:
                continue
            by_day = history.setdefault(tab, {})
            if day.isoformat() not in by_day or stamp > by_day[day.isoformat()][0]:
                by_day[day.isoformat()] = [stamp, basis, source, ranks]
    dest = site / "data" / "rank-history" / (key + ".json")
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(json.dumps(history, ensure_ascii=False, separators=(",", ":")) + "\n")
