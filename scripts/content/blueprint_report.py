"""Blueprint coverage report: does a paper's content cover every syllabus sub-point, every fact
from every angle, at the exam's weights? (docs/CONTENT_DESIGN.md, plan 2026-12-08-06.)

    python scripts/content/blueprint_report.py 3A2            # summary + flags
    python scripts/content/blueprint_report.py 3A2 --chapter ch3

Reads scripts/data/blueprints/<paper>.json and the finished chunks in
course-content/_mastery/<paper>/full-ch*/. A fact is "deep" when it has at least 3 questions
from at least 3 distinct angles (lint rule S8)."""
import importlib.util
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIN_QUESTIONS = 3
MIN_ANGLES = 3


def chapter_of_page(paper: str):
    """The build script's own page → chapter mapping (one source of truth)."""
    spec = importlib.util.spec_from_file_location("build", ROOT / "scripts/build-coach-content.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)  # type: ignore[union-attr]
    assert paper == "3A2", "only 3A2 has a native build so far"
    return lambda page: f"ch{mod.chapter_of(page)}"


def load(paper: str):
    bp = json.loads((ROOT / f"scripts/data/blueprints/{paper}.json").read_text(encoding="utf-8"))
    chapter_of = chapter_of_page(paper)
    files = sorted(f for f in (ROOT / f"course-content/_mastery/{paper}").glob("full-ch*/*.json")
                   if re.search(r"-p\d{4}-\d{4}\.json$", f.name))
    facts, questions = [], []
    for f in files:
        d = json.loads(f.read_text(encoding="utf-8"))
        first = int(re.search(r"-p(\d{4})-", f.name).group(1))
        ch = chapter_of(first)
        for i in d.get("topic_inventory", []):
            facts.append({"key": f"{first}:{i['id']}", "chapter": ch, "subpoint": i.get("subpoint"),
                          "concept": i.get("concept"), "statement": i.get("statement", "")})
        for q in d.get("blooms_assignments", []):
            if q.get("verify") == "drop":
                continue
            L = {o["label"]: len(o["text"]) for o in q["options"]}
            k = q["correct"][0]
            longest = max(L.values())
            questions.append({"id": f"q{first}-{q['id']}", "chapter": ch, "angle": q.get("angle"),
                              "facts": [f"{first}:{x}" for x in q.get("inventory_ids", [])],
                              "key_longest": L.get(k) == longest and list(L.values()).count(longest) == 1})
    return bp, facts, questions


def main() -> None:
    paper = sys.argv[1] if len(sys.argv) > 1 else "3A2"
    only = sys.argv[sys.argv.index("--chapter") + 1] if "--chapter" in sys.argv else None
    bp, facts, questions = load(paper)
    weight = {}
    for s in bp["weights"]["sections"]:
        for c in s["chapters"]:
            weight[c] = weight.get(c, 0) + s["questions"] / len(s["chapters"])
    qs_of = defaultdict(list)
    for q in questions:
        for k in q["facts"]:
            qs_of[k].append(q)

    def deep(f):
        qs = qs_of[f["key"]]
        return len(qs) >= MIN_QUESTIONS and len({q["angle"] for q in qs if q["angle"]}) >= MIN_ANGLES

    chapters = sorted({f["chapter"] for f in facts}, key=lambda c: int(c[2:]))
    print(f"# {paper} blueprint coverage\n")
    print(f"{'ch':5} {'exam%':>6} {'bank%':>6} {'facts':>6} {'qs':>6} {'q/fact':>6} {'deep':>6} {'mapped':>7} {'longest=key':>12}")
    for c in chapters:
        if only and c != only:
            continue
        fs = [f for f in facts if f["chapter"] == c]
        qs = [q for q in questions if q["chapter"] == c]
        print(f"{c:5} {weight.get(c, 0):6.1f} {100 * len(qs) / max(1, len(questions)):6.1f} {len(fs):6} {len(qs):6} "
              f"{len(qs) / max(1, len(fs)):6.2f} {sum(map(deep, fs)):6} {sum(1 for f in fs if f['subpoint']):7} "
              f"{100 * sum(q['key_longest'] for q in qs) / max(1, len(qs)):11.0f}%")

    known = {s["id"] for s in bp["subpoints"]}
    by_sp = defaultdict(list)
    for f in facts:
        if f["subpoint"]:
            by_sp[f["subpoint"]].append(f)
    print("\n## Sub-points\n")
    for s in bp["subpoints"]:
        if only and only not in s["chapters"]:
            continue
        fs = by_sp.get(s["id"], [])
        qs = {q["id"]: q for f in fs for q in qs_of[f["key"]]}
        angles = Counter(q["angle"] for q in qs.values() if q["angle"])
        flag = "NO FACTS" if not fs else ("thin" if sum(map(deep, fs)) < len(fs) else "ok")
        print(f"{s['id']:9} {flag:8} facts {len(fs):4}  questions {len(qs):4}  angles {len(angles):2}  {s['text'][:70]}")
    bad = sorted({f['subpoint'] for f in facts if f['subpoint'] and f['subpoint'] not in known})
    unmapped = sum(1 for f in facts if not f["subpoint"] and (not only or f["chapter"] == only))
    print(f"\nunmapped facts: {unmapped}" + (f"   unknown sub-point ids: {bad}" if bad else ""))
    print(f"total: {len(facts)} facts, {len(questions)} questions, {sum(map(deep, facts))} deep facts")


if __name__ == "__main__":
    main()
