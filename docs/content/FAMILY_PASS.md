# The family pass: one chunk, every fact from every angle

This is how each 3-page chunk is rewritten under `docs/CONTENT_DESIGN.md`. It applies to the 3A2 pilot
first, then to every paper. The pass is done in-session, one chunk at a time, and one chapter goes into
each push.

## Inputs
- The chunk's raw file: `workbench/scratch/content/local/3A2-pAAAA-BBBB.raw.json`. It holds the
  inventory, the lesson and the questions.
- The book pages: `python workbench/scratch/content/local_gen.py prep A-B` writes the page text, plus
  figure PNGs for anything that isn't in the text.
- The blueprint: `scripts/data/blueprints/3A2.json`, the SOPEEC sub-points for the chapter.

## What to change in the raw file
1. **Set `"family_pass": true`** at the top level.
2. **For each fact (`topic_inventory[i]`):**
   - `subpoint`: the blueprint id it serves, such as `"7.e"`.
   - `concept`: one of `component | cause | sequence | value | calc | comparison | figure | rule`.
   - **Retire facts about the book itself**, such as "this chapter begins with…" or "the next section
     covers…". SOPEEC never tests them. Remove the fact from the inventory and its tag from the lesson.
     Questions that tested only those facts are deleted. Their ids simply stop existing, and the app
     ignores old answers to missing questions.
   - **Split a fact that bundles several testable points** into separate facts (new ids `I##`), each
     tagged in the lesson.
3. **For each existing question** (keep its `id`, its key and the fact it tests):
   - **Restyle it to the house style:**
     - Use a completion stem where it reads naturally ("A high percentage of O2 in the flue gas
       indicates ____").
     - Never say "textbook", "the book" or "according to".
     - Aim for 160 characters or fewer.
     - Write the options parallel and about the same length.
   - **Convert numbered-statement combos** (`multi_select_numbered`) into single-fact items.
   - **Give it an `angle`.**
4. **Add questions** until every fact has **at least 3 questions from at least 3 different angles**.
   New ids continue the chunk's numbering (`Q09`, `Q10`, …). Each new question has the same fields:
   `beat`, `inventory_ids`, `bloom_level`, `question_type`, `stem`, `options` (4), `correct`,
   `explanation` (with its `p. N` cite), a `distractor_analysis` entry for every wrong option, and
   `angle`.
5. **Write a why-wrong for every wrong option** that says why it's wrong for this fact. For a
   calculation, it names the mistake that gives that number (gauge vs absolute, missed factor,
   inverted ratio, unit slip, wrong table column). Placeholder lines block the lint.
6. **Calculation facts:** the lesson beat must show one worked example (fenced code block for the
   arithmetic).

## Angles by concept type (choose the ones the fact really has)
| Concept | Angles |
|---|---|
| component | name, describe, purpose, location, contrast, failure |
| cause | cause-effect, effect-cause, prevent, symptom |
| sequence | first-step, next-step, why-step, order |
| value | value, lookup, reverse-lookup, decision |
| calc | calc, solve-for, trap, meaning |
| comparison | pros-cons, contrast, suits |
| figure | label, trace, recognise |
| rule | who, requires, applies-when, consequence |

Any angle may be used on any fact. Three questions on one fact must ask it three genuinely different
ways. The same question with different wording does not count.

## The run
```
python workbench/scratch/content/autofix.py local/3A2-pAAAA-BBBB.raw.json
python workbench/scratch/content/lint.py   local/3A2-pAAAA-BBBB.raw.json   # 0 BLOCK
bash   workbench/scratch/content/ok_finish.sh A-B full-chNN                # lint, finish, crop check
python scripts/content/blueprint_report.py 3A2 --chapter chNN               # coverage
```
After the chapter's last chunk, run `python scripts/build-coach-content.py`, `npx vitest run`, and a
browser walk. Then commit and push.

## Example family (a cause fact, 7.f)
Fact: *"A high O2 reading in the flue gas means excess air; low O2 with CO means too little air."*
- **effect-cause:** "A high percentage of oxygen in the flue gas indicates ____" → excess air.
- **cause-effect:** "If the combustion air supply is reduced below the required amount, the flue gas will show ____" → CO present.
- **symptom:** "An operator sees CO rising while O2 falls toward zero. The burner is short of ____" → air.
- **prevent:** "To prevent the losses that come with very high flue gas O2, the operator should ____" → trim the excess air.
