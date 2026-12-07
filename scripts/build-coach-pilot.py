"""Build the Coach app's pilot content from the _mastery batch output.

    python scripts/build-coach-pilot.py

Reads course-content/_mastery/3A2/pilot_v2/*.json (two chunks of Ch 6 Valves) and writes
src/modules/coach-app/data/3A2-pilot.json: a coach `Course` (src/coach/types.ts) plus the
learner-facing text for every beat and question. Every item is DRAFT (not yet verified).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "course-content/_mastery/3A2/pilot_v2"
OUT = ROOT / "src/modules/coach-app/data/3A2-pilot.json"

CHAPTERS = [
    "Legislation & codes", "ASME Sec I calcs", "Fuels & combustion", "Piping",
    "Traps & insulation", "Valves", "DC machines", "AC theory & machines", "AC systems",
    "Electrical calcs", "Control loops", "Instruments", "DCS & logic", "Safety management",
    "Fire protection",
]
# Pages per chapter in the 3A2 book: a stand-in for exam weight until SOPEEC weights are set.
PAGES = [62, 40, 80, 74, 50, 52, 54, 66, 30, 64, 58, 40, 42, 56, 48]
KIND = {
    "recall_mc": "recall", "fill_blank": "fill", "multi_select_numbered": "multi",
    "negative_except_false": "except", "calculation": "calc", "code_lookup": "lookup",
    "troubleshooting_scenario": "scenario",
}
EXPECTED = {"recall": 30, "fill": 30, "except": 45, "multi": 60, "scenario": 70, "lookup": 90, "calc": 120}
REF = re.compile(r"\s*\[I\d+(?:\s*[,;]\s*I\d+)*\]")
IMG = re.compile(r"!\[([^\]]*)\]\(([^)]+)\)")


FIG_NOTE = re.compile(r"^> \*\*(Figure \d+)[^*]*\*\*[^\n]*?p\. ?(\d+)[^\n]*\n(?:>\s*\n)?", re.M)


def fold_figure_notes(body: str) -> str:
    """The batch writes each figure's caption twice: under the image and again as the first
    line of its note. Keep one, under the image, with the book page added."""
    for m in list(FIG_NOTE.finditer(body)):
        fig, page = m.group(1), m.group(2)
        body = body.replace(m.group(0), "")
        body = re.sub(r"!\[(" + re.escape(fig) + r"[^\]]*)\]", lambda x: f"![{x.group(1)} · p. {page}]", body, count=1)
    return body


def sections(md: str) -> list[tuple[str, str]]:
    parts = re.split(r"^## +", md, flags=re.M)
    out = []
    for p in parts[1:]:
        head, _, body = p.partition("\n")
        out.append((re.sub(r"^\d+\.\s*", "", head.strip()), body.strip()))
    return out


def main() -> None:
    total = sum(PAGES)
    chapters = [
        {"id": f"ch{i + 1}", "title": t, "order": i + 1, "weight": PAGES[i] / total}
        for i, t in enumerate(CHAPTERS)
    ]
    ch6 = chapters[5]
    objectives = [{"id": "ch6-o1", "chapterId": "ch6", "title": "Valve selection and valve types", "order": 1}]
    beats, questions, beat_text, q_text = [], [], {}, {}
    order = 0
    for f in sorted(SRC.glob("3A2-p*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        tag = f.stem.split("-p")[1]
        md = d.get("lesson_markdown_rendered") or d["lesson_markdown"]
        intro = md.split("\n## ", 1)[0].strip()
        for n, (title, body) in enumerate(sections(md), start=1):
            order += 1
            bid = f"b{tag}-{n:02d}"
            facts = sorted(set(re.findall(r"I\d+", " ".join(REF.findall(body)))))
            facts = [f"{tag}:{x}" for x in facts] or [f"{tag}:s{n}"]
            figures = [{"caption": c.replace("–", "·").replace(" · ", " · "), "src": s} for c, s in IMG.findall(body)]
            text = fold_figure_notes(REF.sub("", body)).strip()
            words = len(IMG.sub("", text).split())
            beats.append({
                "id": bid, "chapterId": "ch6", "objectiveId": "ch6-o1", "order": order,
                "factIds": facts, "weight": 0, "learnSeconds": max(30, round(words / 200 * 60) + 10 * len(figures)),
            })
            beat_text[bid] = {"title": title, "body": text, "figures": figures,
                              "intro": intro if n == 1 else None, "pages": tag}
        for q in d["blooms_assignments"]:
            kind = KIND[q["question_type"]]
            qid = f"q{tag}-{q['id']}"
            bid = f"b{tag}-{int(q['beat']):02d}"
            questions.append({
                "id": qid, "beatId": bid, "factIds": [f"{tag}:{x}" for x in q["inventory_ids"]],
                "kind": kind, "expectedSeconds": EXPECTED[kind], **({"lookup": True} if kind == "lookup" else {}),
            })
            q_text[qid] = {
                "stem": q["stem"], "options": [{"label": o["label"], "text": o["text"]} for o in q["options"]],
                "correct": q["correct"][0], "explanation": q["explanation"],
                "why": {x["label"]: x["why_wrong"] for x in q.get("distractor_analysis", [])},
                "reference": q.get("open_book_reference"), "safetyCritical": bool(q.get("safety_critical")),
            }
    nfacts = sum(len(b["factIds"]) for b in beats)
    for b in beats:
        b["weight"] = ch6["weight"] * len(b["factIds"]) / nfacts
    course = {"paperId": "3A2", "chapters": chapters, "objectives": objectives, "beats": beats, "questions": questions}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"status": "draft-unverified", "course": course, "beats": beat_text, "questions": q_text},
                              ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(beats)} beats, {len(questions)} questions, {nfacts} facts -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
