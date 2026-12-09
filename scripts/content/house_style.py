"""House style and fact families for content chunks (docs/CONTENT_DESIGN.md §4.2-4.3).

Used by the content linter (workbench/scratch/content/lint.py): house_style(chunk, block, warn)
appends BLOCK and warn messages. The full rules apply to family-pass chunks (top-level
"family_pass": true); placeholder why-wrong lines block everywhere."""
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]

BLUEPRINT = {s["id"] for s in json.load(open(REPO / "scripts/data/blueprints/3A2.json", encoding="utf-8"))["subpoints"]}
CONCEPTS = {"component", "cause", "sequence", "value", "calc", "comparison", "figure", "rule"}
ANGLES = {  # by concept type; any angle may be used on any fact, these are the expected ones
    "component": {"name", "describe", "purpose", "location", "contrast", "failure"},
    "cause": {"cause-effect", "effect-cause", "prevent", "symptom"},
    "sequence": {"first-step", "next-step", "why-step", "order"},
    "value": {"value", "lookup", "reverse-lookup", "decision"},
    "calc": {"calc", "solve-for", "trap", "meaning"},
    "comparison": {"pros-cons", "contrast", "suits"},
    "figure": {"label", "trace", "recognise"},
    "rule": {"who", "requires", "applies-when", "consequence"},
}
ALL_ANGLES = set().union(*ANGLES.values())
PLACEHOLDER = re.compile(r"not supported by the text|see (the )?explanation|^\s*incorrect\.?\s*$", re.I)
TEXTBOOK = re.compile(r"\b(textbook|the book|according to)\b", re.I)
def house_style(m, block, warn):
    qs = m["blooms_assignments"]
    for q in qs:
        for d in q.get("distractor_analysis", []):
            if PLACEHOLDER.search(d["why_wrong"]): block.append(f"S6 {q['id']} placeholder why-wrong for {d['label']}: '{d['why_wrong']}'")
    if not m.get("family_pass"): return
    neg = [q for q in qs if q["question_type"] == "negative_except_false"]
    if len(neg) > 1: block.append(f"S5 {len(neg)} NOT/EXCEPT questions in one chunk (max 1)")
    for q in qs:
        if TEXTBOOK.search(q["stem"]): block.append(f"S1 {q['id']} stem mentions the textbook: '{TEXTBOOK.search(q['stem']).group(0)}'")
        if q["question_type"] == "multi_select_numbered": block.append(f"S2 {q['id']} numbered-statement combo: write single-fact items")
        if q["question_type"] == "negative_except_false" and not re.search(r"\b(NOT|EXCEPT|FALSE)\b", q["stem"]): block.append(f"S5 {q['id']} NOT/EXCEPT word must be in capitals")
        if q["question_type"] == "calculation":
            for d in q.get("distractor_analysis", []):
                if len(d["why_wrong"]) < 15: warn.append(f"S6 {q['id']} calc distractor {d['label']} must name the mistake: '{d['why_wrong']}'")
        if q["question_type"] in ("recall_mc", "fill_blank") and len(q["stem"]) > 160: warn.append(f"S7 {q['id']} stem {len(q['stem'])} chars (aim <= 160)")
        if q.get("angle") not in ALL_ANGLES: block.append(f"S8 {q['id']} angle '{q.get('angle')}' not one of {sorted(ALL_ANGLES)}")
    by_fact = {}
    for q in qs:
        for i in q["inventory_ids"]: by_fact.setdefault(i, []).append(q)
    for i in m["topic_inventory"]:
        if i.get("subpoint") not in BLUEPRINT: block.append(f"S8 {i['id']} subpoint '{i.get('subpoint')}' not in the blueprint")
        if i.get("concept") not in CONCEPTS: block.append(f"S8 {i['id']} concept '{i.get('concept')}' not one of {sorted(CONCEPTS)}")
        fq = by_fact.get(i["id"], [])
        angles = {q.get("angle") for q in fq}
        if len(fq) < 3 or len(angles) < 3: block.append(f"S8 {i['id']} has {len(fq)} questions / {len(angles)} angles (needs 3 / 3)")
    L = 0
    for q in qs:
        lens = {o["label"]: len(o["text"]) for o in q["options"]}; top = max(lens.values())
        L += lens[q["correct"][0]] == top and list(lens.values()).count(top) == 1
    if qs and L / len(qs) > 0.25: warn.append(f"S9 key is the uniquely longest option in {L}/{len(qs)} questions (aim <= 25%)")
