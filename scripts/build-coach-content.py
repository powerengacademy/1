"""Build the Coach app's content for a paper from the _mastery batch output.

    python scripts/build-coach-content.py            # 3A2: every chapter generated so far
    python scripts/build-coach-content.py --pilot    # 3A2: the Valves pilot (pilot_v2) only

Reads course-content/_mastery/3A2/full-chNN/3A2-p*.json (scripts/generate_mastery_course.py,
one batch tag per chapter, teaching pages only), applies the independent check where it ran (questions it marked
"drop" are left out, its fixes are already applied by `verify-collect`, and lesson
corrections are applied where the quoted text is found exactly once), and writes:

  src/modules/coach-app/data/3A2/index.json          the course (every chapter, topic and
                                                     question, ids only) + titles, lessons,
                                                     figures: small, loaded with the app
  src/modules/coach-app/data/3A2/chN.lessons.json    each topic's text + each lesson's intro
  src/modules/coach-app/data/3A2/chN.questions.json  each question's text
  src/modules/coach-app/data/3A2/chapters.ts         the per-chapter files the server serves
  workbench/scratch/content/3A2-build-report.md      what was dropped or corrected, for review

Lesson titles come from scripts/data/3A2-lesson-titles.json (written by hand, keyed by lesson
id); a lesson without one is named after its first topics. Every item is a DRAFT
(not yet verified by a certified power engineer) and the app says so.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MASTERY = ROOT / "course-content/_mastery/3A2"
OUT = ROOT / "src/modules/coach-app/data/3A2"
TITLES = ROOT / "scripts/data/3A2-lesson-titles.json"
REPORT = ROOT / "workbench/scratch/content/3A2-build-report.md"

CHAPTERS = [
    "Legislation & codes", "ASME Sec I calcs", "Fuels & combustion", "Piping",
    "Traps & insulation", "Valves", "DC machines", "AC theory & machines", "AC systems",
    "Electrical calcs", "Control loops", "Instruments", "DCS & logic", "Safety management",
    "Fire protection",
]
# PDF page where each chapter starts (the book's own bookmarks); a chunk belongs to the
# chapter whose range holds its first page.
CHAPTER_START = [6, 68, 108, 188, 262, 312, 364, 418, 484, 514, 578, 636, 676, 718, 774]
# Pages per chapter in the 3A2 book (used only to split a section that spans chapters).
PAGES = [62, 40, 80, 74, 50, 52, 54, 66, 30, 64, 58, 40, 42, 56, 48]
# Exam weight (founder 2026-12-08: mocks follow the exam, not the book). SOPEEC publishes no
# per-section split (syllabus, sopeec.org and the TSSA guide checked), so these are the published
# Power Engineering 101 counts for 3A2, which the founder's mocks use and a second vendor's
# estimate corroborates. Unofficial: replace if SOPEEC publishes its own. A section that spans
# chapters is split between them by page count.
EXAM = [  # (category, questions on the 100-question paper, 1-based chapters)
    ("Codes & Legislation", 8, [1, 2]),
    ("Fuel & Combustion + Combustion & Flue Gas", 9 + 10, [3]),
    ("Piping + Valves & Insulation", 7 + 7, [4, 5, 6]),
    ("DC Theory", 7, [7]),
    ("AC Theory", 7, [8]),
    ("AC Systems", 7, [9]),
    ("Electrical Calculations 1 + 2", 3 + 3, [10]),
    ("Instrumentation & Controls", 13, [11, 12]),
    ("DCS", 13, [13]),
    ("Safety Programs", 5, [14]),
    ("Fire Systems", 1, [15]),
]


def exam_weights() -> list[float]:
    """Each chapter's share of the paper's questions (sums to 1)."""
    w = [0.0] * len(CHAPTERS)
    for _, n, chs in EXAM:
        pages = sum(PAGES[c - 1] for c in chs)
        for c in chs:
            w[c - 1] = n * PAGES[c - 1] / pages
    total = sum(n for _, n, _ in EXAM)
    assert total == 100 and all(w), "every chapter needs an exam section, and the sections must sum to 100"
    return [x / total for x in w]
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


def chapter_of(page: int) -> int:
    """1-based chapter number for a PDF page."""
    n = 1
    for i, start in enumerate(CHAPTER_START):
        if page >= start:
            n = i + 1
    return n


def apply_corrections(md: str, errors: list[dict], log: list[str], where: str) -> str:
    """The checker quotes the wrong text and gives a correction; apply it only where the quote
    is found exactly once (anything else is left for the human reviewer)."""
    for e in errors:
        q, fix = (e.get("quote") or "").strip(), (e.get("correction") or "").strip()
        if q and fix and md.count(q) == 1:
            md = md.replace(q, fix)
            log.append(f"- **{where}** corrected: “{q}” → “{fix}” ({e.get('problem', '')})")
        else:
            log.append(f"- **{where}** NOT applied (quote not found once): “{q}” · {e.get('problem', '')} · suggested: {fix}")
    return md


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pilot", action="store_true", help="build from pilot_v2 (Valves, 2 chunks)")
    args = ap.parse_args()

    dirs = [MASTERY / "pilot_v2"] if args.pilot else sorted(MASTERY.glob("full-ch*"))
    files = sorted(f for d in dirs for f in d.glob("3A2-p*.json") if not f.name.endswith((".error.json", ".verify.json")))
    if not files:
        raise SystemExit("No generated chunks found in course-content/_mastery/3A2/full-ch*. Generate them first, or pass --pilot.")
    titles = json.loads(TITLES.read_text(encoding="utf-8")) if TITLES.exists() else {}

    weights = exam_weights()
    chapters = [{"id": f"ch{i + 1}", "title": t, "order": i + 1, "weight": weights[i]} for i, t in enumerate(CHAPTERS)]
    beats, questions, objectives, lessons = [], [], [], []
    beat_titles, figures = {}, {}
    text: dict[str, dict] = {}  # chN -> {"beats": {}, "intros": {}, "questions": {}}
    log: list[str] = []
    stats = Counter()
    order_in_ch = Counter()

    for f in files:
        d = json.loads(f.read_text(encoding="utf-8"))
        m = re.search(r"-p(\d{4})-(\d{4})$", f.stem)
        first, last = int(m.group(1)), int(m.group(2))
        ch = f"ch{chapter_of(first)}"
        key = f"{first}"  # ids: b<first page>-NN, q<first page>-QNN
        lesson_id = f"{ch}-p{first}"
        order_in_ch[ch] += 1
        t = text.setdefault(ch, {"beats": {}, "intros": {}, "questions": {}})

        md = d.get("lesson_markdown_rendered") or d["lesson_markdown"]
        if d.get("lesson_errors"):
            md = apply_corrections(md, d["lesson_errors"], log, f.stem)
        intro = md.split("\n## ", 1)[0].strip() if "\n## " in md else None
        # Each fact's SOPEEC syllabus sub-point (scripts/data/blueprints/3A2.json), once the family
        # pass has mapped it.
        sub = {i["id"]: i["subpoint"] for i in d.get("topic_inventory", []) if i.get("subpoint")}
        beat_ids = []
        for n, (title, body) in enumerate(sections(md), start=1):
            bid = f"b{key}-{n:02d}"
            facts = sorted(set(re.findall(r"I\d+", " ".join(REF.findall(body)))))
            facts = [f"{key}:{x}" for x in facts] or [f"{key}:s{n}"]
            figs = [{"caption": c, "src": s} for c, s in IMG.findall(body)]
            body_text = fold_figure_notes(REF.sub("", body)).strip()
            words = len(IMG.sub("", body_text).split())
            subpoints = sorted({sub[x.split(":")[1]] for x in facts if sub.get(x.split(":")[1])})
            beats.append({
                "id": bid, "chapterId": ch, "objectiveId": lesson_id, "order": len(beats) + 1,
                "factIds": facts, "weight": 0, "learnSeconds": max(30, round(words / 200 * 60) + 10 * len(figs)),
                **({"subpoints": subpoints} if subpoints else {}),
            })
            beat_titles[bid] = title
            if figs:
                figures[bid] = figs
            t["beats"][bid] = body_text
            beat_ids.append(bid)
        if not beat_ids:
            stats["chunks_without_topics"] += 1
            log.append(f"- **{f.stem}**: no topics (skipped)")
            continue
        if intro:
            t["intros"][lesson_id] = intro

        for q in d["blooms_assignments"]:
            verdict = q.get("verify", "unchecked")
            stats[f"q_{verdict}"] += 1
            if verdict == "drop":
                log.append(f"- **{f.stem} {q['id']}** dropped: {q.get('verify_reason', '')}")
                continue
            kind = KIND[q["question_type"]]
            qid = f"q{key}-{q['id']}"
            bid = f"b{key}-{int(q['beat']):02d}"
            if bid not in beat_titles:
                stats["q_unknown_topic"] += 1
                continue
            questions.append({
                "id": qid, "beatId": bid, "factIds": [f"{key}:{x}" for x in q["inventory_ids"]],
                "kind": kind, "expectedSeconds": EXPECTED[kind], **({"lookup": True} if kind == "lookup" else {}),
                **({"angle": q["angle"]} if q.get("angle") else {}),
            })
            t["questions"][qid] = {
                "stem": q["stem"], "options": [{"label": o["label"], "text": o["text"]} for o in q["options"]],
                "correct": q["correct"][0], "explanation": q["explanation"],
                "why": {x["label"]: x["why_wrong"] for x in q.get("distractor_analysis", [])},
                "reference": q.get("open_book_reference"), "safetyCritical": bool(q.get("safety_critical")),
                **({"checked": verdict} if verdict != "unchecked" else {}),
            }

        names = [beat_titles[b] for b in beat_ids]
        objectives.append({"id": lesson_id, "chapterId": ch, "title": names[0], "order": order_in_ch[ch]})
        lessons.append({
            "id": lesson_id, "chapterId": ch, "order": order_in_ch[ch], "pages": f"{first}-{last}",
            "title": titles.get(lesson_id) or (names[0] if len(names) == 1 else f"{names[0]}, {names[1][:1].lower()}{names[1][1:]}"),
            "beatIds": beat_ids,
        })

    # A topic's weight: its chapter's share of the paper, split by how many facts it holds.
    for c in chapters:
        bs = [b for b in beats if b["chapterId"] == c["id"]]
        nf = sum(len(b["factIds"]) for b in bs) or 1
        for b in bs:
            b["weight"] = c["weight"] * len(b["factIds"]) / nf

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("ch*.json"):
        old.unlink()
    blobs = {ch: (json.dumps({"beats": t["beats"], "intros": t["intros"]}, ensure_ascii=False, separators=(",", ":")),
                  json.dumps(t["questions"], ensure_ascii=False, separators=(",", ":"))) for ch, t in text.items()}
    index = {
        "status": "draft-unverified", "paperId": "3A2",
        # Changes when a chapter's text changes, so browsers can cache each version for good.
        "versions": {ch: hashlib.sha1((a + b).encode("utf-8")).hexdigest()[:10] for ch, (a, b) in blobs.items()},
        "course": {"paperId": "3A2", "chapters": chapters, "objectives": objectives, "beats": beats, "questions": questions},
        "beatTitles": beat_titles, "figures": figures, "lessons": lessons,
        "answers": {qid: q["correct"] for t in text.values() for qid, q in t["questions"].items()},
    }
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for ch, (a, b) in blobs.items():
        (OUT / f"{ch}.lessons.json").write_text(a, encoding="utf-8")
        (OUT / f"{ch}.questions.json").write_text(b, encoding="utf-8")
    loaders = "\n".join(
        f"  {ch}: {{ lessons: () => import('./{ch}.lessons.json'), questions: () => import('./{ch}.questions.json') }},"
        for ch in sorted(text, key=lambda x: int(x[2:]))
    )
    (OUT / "chapters.ts").write_text(
        "// Generated by scripts/build-coach-content.py. The chapters built so far, loaded on demand by the server.\n"
        "export const CHAPTER_FILES: Record<string, { lessons: () => Promise<{ default: unknown }>; questions: () => Promise<{ default: unknown }> }> = {\n"
        f"{loaders}\n}};\n", encoding="utf-8")

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        f"# 3A2 content build\n\n{len(files)} chunks · {len(lessons)} lessons · {len(beats)} topics · {len(questions)} questions\n\n"
        f"Question checks: {dict((k[2:], v) for k, v in stats.items() if k.startswith('q_'))}\n\n"
        "## Corrections and drops\n\n" + ("\n".join(log) or "None.") + "\n", encoding="utf-8")
    sizes = {p.name: p.stat().st_size for p in OUT.glob("*.json")}
    print(f"{len(lessons)} lessons, {len(beats)} topics, {len(questions)} questions in {len(text)} chapters")
    print(f"index.json {sizes['index.json'] // 1024} KB; chapter files {sum(v for k, v in sizes.items() if k != 'index.json') // 1024} KB")
    print(f"checks: {dict(stats)} · report: {REPORT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
