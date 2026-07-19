/**
 * @module modules/learning/lesson-flow
 * THE LESSON TEMPLATE — the single, designed-once pedagogy spine every objective
 * is delivered through (CLAUDE.md §4). The runner renders ANY LessonFlow that
 * conforms to this shape; nothing else invents lesson structure.
 *
 * Spine: ORIENT (what you'll be able to do + the plant-floor why) -> TEACH IN
 * CHUNKS (one idea at a time, worked examples inline) interleaved with
 * CHECK-AS-YOU-GO retrieval -> GUIDED PRACTICE (scaffolded) -> MASTERY CHECK.
 *
 * buildLessonFlowFromMarkdown() is deterministic + accuracy-safe (verbatim
 * source), with exactly ONE sanctioned exception: when a heading-less chunk's
 * title was derived from its leading bold lead-in, that lead-in is stripped
 * from the chunk body — ONLY when the bold text equals the derived heading
 * verbatim (same normalization deriveHeading applies) — because the runner
 * renders the heading AND the body, so the learner read every derived title
 * twice (live audit 2026-07-17). Nothing is reworded and nothing is lost: the
 * stripped text IS the rendered heading. ##-headed lessons keep their body
 * verbatim. Headed lessons chunk on their ## sections. Heading-less prose chunks
 * on IDEA boundaries (bolded lead-ins -> titled chunks; long paragraphs split on
 * sentences; trivially short chunks merged). The question bank is split MASTERY
 * FIRST — the certification gate is reserved (~30% of the bank, bounded 3..6)
 * before anything else, so a beat-heavy lesson can't starve it down to two items
 * (live report: 3A1 elementary algebra, an 18-question bank certifying on 2).
 * Checks come next (one per concept chunk, EXCLUDING the misconceptions/summary
 * block — consolidation, not new content), then practice gets the remainder.
 * `underQuestioned` flags objectives whose TOTAL bank is too small to fund both
 * the design check target (~75% of concept beats) and a minimum mastery gate — a
 * content-pipeline signal (the real fix is more authored questions, which is
 * human-owned). Tuned across several adversarial review rounds.
 */

export interface LessonOrient {
  outcome: string;
  hook: string;
}

export type LessonStepType = 'teach' | 'check';

export interface TeachStep {
  type: 'teach';
  id: string;
  heading: string;
  markdown: string;
  workedExample: boolean;
  misconceptions: boolean;
}

export interface CheckStep {
  type: 'check';
  id: string;
  questionId: string;
  /**
   * Heading of the concept beat this check follows — the accurate re-read pointer
   * for wrong-answer remediation (Stage-1 #2 / audit S3). With concept-matched
   * placement this is the beat that actually teaches the tested concept.
   */
  reteachHeading: string;
}

export type LessonStep = TeachStep | CheckStep;

export interface LessonFlow {
  orient: LessonOrient;
  steps: LessonStep[];
  practiceQuestionIds: string[];
  masteryQuestionIds: string[];
  sourceNote: string | null;
  /** True when the bank is too thin to check most concept chunks (content signal). */
  underQuestioned: boolean;
}

const HEADING_RE = /^##\s+(.+?)\s*$/gm;
const SOURCE_RE = /(^|\n)\s*source:\s*[\s\S]+$/i;
const CHUNK_TARGET_WORDS = 75;
const PARAGRAPH_MAX_WORDS = 100;
const MIN_CHUNK_WORDS = 35;
const STAKES_RE =
  /wreck|ruin|trip|explos|injur|waste|fail|alarm|consequence|wrong|damage|hazard|burst|seize|danger|fatal|overpressure|scald|starve|melt|rupture/i;
const MISCONCEPTION_RE =
  /misconception|exam trap|pitfall|common (mistake|error)|do not confuse|be careful|watch out|a frequent error|in summary|key takeaway|to recap/i;
const WORKED_RE = /worked example|worked through|step[- ]by[- ]step/i;

function words(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function slug(s: string, i: number): string {
  const base = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return base ? `${i}-${base}` : `chunk-${i}`;
}

interface RawChunk {
  heading: string;
  markdown: string;
}

/**
 * Title a heading-less chunk from its bolded lead-in (verbatim). '' if none.
 * Cap raised 70->100 (audit finding), then 100->150 (live trig lesson: a
 * 115-char lead-in — "Finding an angle from a ratio — inverse functions
 * versus reciprocal functions (a critical, commonly confused pair)" — fell
 * through the 100 cap exactly as the 70 cap once did: no heading derived, so
 * its content silently merged into an adjacent beat with no concept slug of
 * its own, leaving two questions permanently untaggable and stuck on
 * positional placement). A lead-in even 1-2 chars over the cap isn't just
 * left heading-less — in splitOnLeadIns below, the identical cap on the SAME
 * regex shape means it isn't recognized as starting a new chunk at all,
 * silently merging two distinct beats together.
 */
function deriveHeading(md: string): string {
  const lead = md.match(/^\s*\*\*([^*]{2,150}?)\*\*/);
  if (!lead) return '';
  return lead[1]!.trim().replace(/[:.]\s*$/, '');
}

// $$...$$ (display) tried first so it's never mistaken for two single-$ spans;
// $...$ (inline) is the FAR more common form in this corpus (566 \frac / 489 ^
// occurrences against only 222 $$ blocks across the published bank) — e.g. "the
// frequency $f$ relates to poles $p$" — and was unprotected until this fix.
const MATH_SPAN_RE = /\$\$[\s\S]*?\$\$|\$[^$\n]+?\$/g;

/** Character ranges [start, end) covered by $$...$$ or $...$ math spans in `text`. */
function mathSpans(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  for (const m of text.matchAll(MATH_SPAN_RE)) {
    spans.push([m.index!, m.index! + m[0].length]);
  }
  return spans;
}

/** True when `idx` sits strictly inside one of `spans` — never a safe split point. */
function insideMathSpan(spans: Array<[number, number]>, idx: number): boolean {
  return spans.some(([start, end]) => idx > start && idx < end);
}

/** Split a paragraph at each sentence-starting bolded lead-in (one idea each). */
function splitOnLeadIns(p: string): string[] {
  const re = /\*\*[^*\n]{2,150}?\*\*/g;
  const cuts: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(p)) !== null) {
    const before = p.slice(0, m.index).trimEnd();
    // A bold phrase that opens a LIST ITEM ("1. **Analyze the problem** — …",
    // "- **The inverse functions** …") is item emphasis, not a new-idea lead-in.
    // The old rule saw the list marker's own "1." as a sentence end and cut
    // there, shredding every numbered list whose items start bold: the marker
    // digit stranded at the tail of one piece, the item text opening the next —
    // rendered live as broken numbering (user report: "the 8 steps are not
    // numbered", 3a1-t1-a; same artifact confirmed in 3b1-t15-b's zeolite list).
    if (/(^|\n)\s*(?:\d{1,3}[.)]|[-*+])$/.test(before)) continue;
    if (m.index === 0 || /[.!?]$/.test(before)) cuts.push(m.index);
  }
  if (cuts.length <= 1) return [p];
  const starts = cuts[0] === 0 ? cuts : [0, ...cuts];
  const out: string[] = [];
  for (let i = 0; i < starts.length; i++) {
    const piece = p.slice(starts[i]!, i + 1 < starts.length ? starts[i + 1]! : p.length).trim();
    if (piece) out.push(piece);
  }
  return out;
}

/**
 * Split an over-long paragraph on sentence boundaries into near-even pieces.
 *
 * Two bugs in one, both from the same cause. A `$$...$$` block routinely
 * contains decimal points (9.81, 3.6, 113.10) that the sentence regex
 * `[^.!?]+[.!?]+(?:\s|$)` was never built to see past: it requires a `.!?`
 * to be immediately followed by whitespace to count as a sentence end, and a
 * mid-number period (in "9.81") never is. When no starting position between
 * two real sentence boundaries can produce a match, `matchAll` doesn't
 * include that unmatched span at all — it's silently DROPPED, not just
 * mis-split. So the original `p.match(...)` + reassemble approach could
 * both (a) cut a formula's `$$` delimiters into two independently-rendered
 * beats, each then failing to parse as math and printing raw LaTeX source,
 * and (b) lose the formula and surrounding prose entirely from the lesson.
 *
 * Fixed by treating regex matches as candidate CUT POINTS only, and slicing
 * the original string between them — so every character of `p` is always
 * accounted for regardless of match gaps — while any cut point that would
 * land inside a `$$...$$` OR `$...$` span is skipped, merging that span into
 * its neighbouring sentence instead of ever splitting through it. Inline
 * `$...$` math (short expressions like "$f$", "$N$") is the dominant form in
 * this corpus and is exactly as vulnerable to being torn in half as `$$...$$`
 * — each half then renders as raw, unclosed LaTeX in its own beat.
 */
function splitLongParagraph(p: string): string[] {
  if (words(p) <= PARAGRAPH_MAX_WORDS) return [p];
  const spans = mathSpans(p);
  const rawMatches = [...p.matchAll(/[^.!?]+[.!?]+(?:\s|$)/g)];
  const cuts: number[] = [];
  for (const m of rawMatches) {
    const boundary = m.index! + m[0].length;
    if (insideMathSpan(spans, boundary)) continue;
    // Same list-marker guard as splitOnLeadIns: "1. " is a marker, not a
    // sentence end — cutting there tears a numbered list across two beats.
    if (/(^|\n)\s*(?:\d{1,3}[.)]|[-*+])$/.test(p.slice(0, boundary).trimEnd())) continue;
    cuts.push(boundary);
  }
  if (cuts.length === 0 || cuts[cuts.length - 1] !== p.length) cuts.push(p.length);
  const sentences: string[] = [];
  let start = 0;
  for (const cut of cuts) {
    if (cut > start) sentences.push(p.slice(start, cut));
    start = cut;
  }
  if (sentences.length === 0) sentences.push(p);

  const totalWords = words(p);
  const pieces = Math.max(2, Math.ceil(totalWords / PARAGRAPH_MAX_WORDS));
  const target = Math.ceil(totalWords / pieces); // near-even, not greedy
  const out: string[] = [];
  let buf = '';
  let bw = 0;
  for (const s of sentences) {
    buf += s;
    bw += words(s);
    if (bw >= target) {
      out.push(buf.trim());
      buf = '';
      bw = 0;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out.length ? out : [p];
}

/** Truncation guard: drop a short, mid-sentence trailing fragment. */
function dropTrailingFragment(chunks: RawChunk[]): void {
  if (chunks.length <= 1) return;
  const tail = chunks[chunks.length - 1]!.markdown.trim();
  const endsClean = /[.!?:)"'"\]]$/.test(tail) || /\*\*$/.test(tail);
  if (!endsClean && words(tail) < 25) chunks.pop();
}

/**
 * The ONE sanctioned exception to verbatim source preservation (see the module
 * doc): a heading-less chunk whose title was derived FROM its leading bold
 * lead-in (deriveHeading) would otherwise render that sentence twice — once as
 * the beat heading, again as the restated bold first line of the body (live
 * audit 2026-07-17: "Variable cheat-sheet — keep this open while you compute"
 * read as the heading AND the opening line, on every derived-title beat).
 * Strip the leading `**…**` span, plus an immediately-following em/en-dash,
 * colon, or period separator on the same line, and surrounding whitespace.
 *
 * Hard guards — all three must hold or the chunk is left untouched:
 *  1. the chunk HAS a heading (the hook and word-budget continuations don't);
 *  2. the bold text, normalized exactly as deriveHeading normalizes it, EQUALS
 *     the heading — never a fuzzy deletion of content (this also skips a chunk
 *     whose heading was hoisted in by balanceMerge over different body text);
 *  3. the remainder is non-empty — a bold-only chunk keeps its body.
 *
 * Runs ONLY in the heading-less branch of splitChunks, AFTER all chunking
 * decisions (word budgets, merges, trailing-fragment drops), so beat
 * boundaries, headings, concept keys, and the flow SHAPE (lesson-resume) are
 * byte-identical to the pre-strip build — only the duplicated span leaves the
 * body. ##-headed lessons never enter this path: their body stays verbatim.
 */
function stripLeadInMatchingHeading(chunk: RawChunk): void {
  if (!chunk.heading) return;
  const lead = chunk.markdown.match(/^\s*\*\*([^*]{2,150}?)\*\*/);
  if (!lead) return;
  if (lead[1]!.trim().replace(/[:.]\s*$/, '') !== chunk.heading) return;
  const rest = chunk.markdown
    .slice(lead[0].length)
    // Separator directly after the closing ** on the same line: em/en dash, or
    // a colon/period only when whitespace (or end) follows — never ".5"-style
    // digits. A newline first means no separator (list markers stay intact).
    .replace(/^[ \t]*(?:—|–|:(?=\s|$)|\.(?=\s|$))/, '')
    .trim();
  if (!rest) return;
  chunk.markdown = rest;
}

/** Merge a trivially short concept chunk into its previous neighbour (not the hook). */
function balanceMerge(chunks: RawChunk[]): void {
  for (let i = chunks.length - 1; i >= 2; i--) {
    if (words(chunks[i]!.markdown) < MIN_CHUNK_WORDS) {
      const prev = chunks[i - 1]!;
      prev.markdown = `${prev.markdown}\n\n${chunks[i]!.markdown}`;
      if (!prev.heading) prev.heading = chunks[i]!.heading;
      chunks.splice(i, 1);
    }
  }
}

function splitChunks(body: string): { chunks: RawChunk[]; sourceNote: string | null } {
  let sourceNote: string | null = null;
  let text = body;
  const sm = body.match(SOURCE_RE);
  if (sm) {
    sourceNote = sm[0].replace(/^\s*\n?/, '').trim();
    text = body.slice(0, sm.index).trimEnd();
  }

  const matches = [...text.matchAll(HEADING_RE)];
  if (matches.length === 0) {
    const paras = text.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
    const chunks: RawChunk[] = [];
    if (paras.length > 0) {
      chunks.push({ heading: '', markdown: paras[0]! }); // the hook
      const units: { text: string; hasLead: boolean }[] = [];
      for (const p of paras.slice(1)) {
        for (const piece of splitOnLeadIns(p)) {
          for (const sub of splitLongParagraph(piece)) {
            // Same cap as deriveHeading/splitOnLeadIns (audit round 2, 3B pass):
            // this is a THIRD, separate regex instance that decides whether a
            // paragraph starts a NEW chunk at all — a lead-in over the cap here
            // silently merges into the PRECEDING chunk, losing its own heading
            // and beat boundary entirely, not just failing to derive one.
            // Missed when the other two were raised; confirmed live (3b1-t14-a's
            // 73-char cascade-control lead-in never started its own chunk).
            units.push({ text: sub, hasLead: /^\s*\*\*[^*]{2,150}?\*\*/.test(sub) });
          }
        }
      }
      let buf: string[] = [];
      let bw = 0;
      const flush = () => {
        if (buf.length === 0) return;
        const markdown = buf.join('\n\n');
        chunks.push({ heading: deriveHeading(markdown), markdown });
        buf = [];
        bw = 0;
      };
      for (const u of units) {
        if (buf.length > 0 && (u.hasLead || bw >= CHUNK_TARGET_WORDS)) flush();
        buf.push(u.text);
        bw += words(u.text);
      }
      flush();
      balanceMerge(chunks);
      dropTrailingFragment(chunks);
      // Last, so every chunking decision above ran on the untouched source.
      for (const c of chunks) stripLeadInMatchingHeading(c);
    }
    return { chunks, sourceNote };
  }

  const chunks: RawChunk[] = [];
  const preamble = text.slice(0, matches[0]!.index).trim();
  if (preamble) chunks.push({ heading: 'Overview', markdown: preamble });
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i]!;
    const heading = m[1]!.trim();
    const start = m.index! + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1]!.index! : text.length;
    const markdown = text.slice(start, end).trim();
    if (markdown || heading) chunks.push({ heading, markdown });
  }
  return { chunks, sourceNote };
}

/**
 * A beat is a WORKED EXAMPLE only when AUTHORED as one — driven by an explicit
 * marker, NOT a number-detector (Stage-1 #4 / audit S2). The old `hasCalculation`
 * regex badged any beat containing a digit+operator, so non-worked beats were
 * labelled "Worked example" and a genuinely calc-heavy topic with no worked steps
 * still got a (false) badge. Authoring contract (Stage 2/3 populate it): a beat is
 * a worked example iff it carries a "Worked example" heading or bold lead-in, or an
 * explicit `<!-- worked-example -->` marker.
 */
const WORKED_MARKER_RE = /<!--\s*worked[-\s]?example\s*-->/i;
function isWorkedExampleBeat(c: RawChunk): boolean {
  if (WORKED_MARKER_RE.test(c.markdown)) return true;
  if (WORKED_RE.test(c.heading)) return true;
  const lead = c.markdown.match(/^\s*\*\*([^*]{2,150}?)\*\*/);
  return !!lead && WORKED_RE.test(lead[1]!);
}

/**
 * Worked-example-before-any-calc-check (CLAUDE.md §4): advance every check in
 * `checkAt` past any run of immediately-following worked-example beats, so the
 * technique is always demonstrated before the learner is asked to apply it —
 * whether the check got there by concept-tag match or positional fallback.
 *
 * A beat can hold more than one check (`checkAt` maps to an array): two
 * questions can legitimately both belong right after the same worked example
 * — e.g. one concept-tagged directly to the worked-example beat itself, and
 * another concept-tagged to the rule beat just before it and advancing in.
 * Stranding the second one on the bare rule (the old single-slot behaviour)
 * is a worse outcome than two checks appearing back to back, so advancement
 * always runs to the end of the worked-example run and APPENDS rather than
 * stopping at the first occupied beat. Mutates in place.
 */
function advancePastWorkedExamples(
  checkAt: Map<number, string[]>,
  chunkWorked: readonly boolean[],
  chunkCount: number,
): void {
  for (const [beat, qids] of [...checkAt.entries()]) {
    let target = beat;
    let next = beat + 1;
    while (next < chunkCount && chunkWorked[next]) {
      target = next;
      next += 1;
    }
    if (target !== beat) {
      checkAt.delete(beat);
      checkAt.set(target, [...(checkAt.get(target) ?? []), ...qids]);
    }
  }
}

/**
 * A check anchored to beat i must land after the WHOLE logical beat, not spliced
 * between the beat and its own continuation. In a heading-less prose lesson the
 * word-budget batching (flush at CHUNK_TARGET_WORDS) starts a new chunk mid-idea
 * whenever the next paragraph has no bold lead-in — that chunk gets heading ''
 * and is a CONTINUATION of the anchor's idea, not a new beat. A check placed on
 * the anchor then renders before the half of the content it actually tests
 * (live report, trig lesson 3a1-t1-b: the reciprocal-functions bullet defining
 * secant/cosecant/cotangent landed in the '' continuation chunk, and the
 * concept-tagged "definition of secant" check rendered BEFORE it — "i haven't
 * even been taught about that yet"). Advance past the run of ''-heading chunks.
 *
 * Only advances when the anchor itself HAS a heading: in a run of untitled
 * chunks (a lesson or region with no lead-ins at all) continuation cannot be
 * distinguished from a genuinely new untitled idea, and advancing would pile
 * every check at the end — that case keeps the old placement. ##-headed lessons
 * are unaffected (every chunk carries its section heading, '' never occurs).
 * Same append-don't-block semantics as advancePastWorkedExamples. Mutates in place.
 */
function advancePastContinuations(checkAt: Map<number, string[]>, chunks: readonly RawChunk[]): void {
  for (const [beat, qids] of [...checkAt.entries()]) {
    if (!chunks[beat] || chunks[beat]!.heading === '') continue;
    let target = beat;
    let next = beat + 1;
    while (next < chunks.length && chunks[next]!.heading === '') {
      target = next;
      next += 1;
    }
    if (target !== beat) {
      checkAt.delete(beat);
      checkAt.set(target, [...(checkAt.get(target) ?? []), ...qids]);
    }
  }
}

/**
 * Stable concept key for a beat = a slug of its heading. A question anchors to the
 * beat that teaches its concept by carrying a matching `conceptTag` (Stage-1 #2 /
 * audit S3); the engine then places that check right after the beat instead of by
 * raw position.
 */
function beatConceptKey(heading: string): string {
  return heading
    ? heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
    : '';
}

/**
 * The wrong-answer "re-read {heading}" pointer must never be blank (audit P1
 * #7): a chunk in a heading-less lesson legitimately has `heading === ''`
 * (word-count-split chunks with no bolded lead-in — see `deriveHeading`), so
 * walk backward for the nearest chunk that DOES have one; a lesson with no
 * headings at all falls back to the objective title rather than an empty
 * quoted string.
 */
function nearestHeading(chunks: readonly RawChunk[], i: number, fallback: string): string {
  for (let j = i; j >= 0; j--) {
    if (chunks[j]!.heading) return chunks[j]!.heading;
  }
  return fallback;
}

function selectHook(md: string): string {
  const plain = md.replace(/[#*`>_]/g, '').replace(/\s+/g, ' ').trim();
  const sentences = plain.match(/[^.!?]+[.!?]+/g) ?? [plain];
  const stakes = sentences.find((s) => STAKES_RE.test(s));
  return (stakes ?? sentences[0] ?? plain).trim();
}

export function buildLessonFlowFromMarkdown(
  body: string,
  objectiveTitle: string,
  questions: ReadonlyArray<string | { id: string; conceptTag?: string | null; difficultyValue?: number | null }>,
  opts?: { outcome?: string | null },
): LessonFlow {
  const { chunks, sourceNote } = splitChunks(body || '');

  // Concept chunks eligible for a check: every chunk after the intro EXCEPT the
  // misconceptions / summary block (consolidation, not new content to retrieve).
  // Only "misconception" itself is trusted UNCONDITIONALLY (heading or body,
  // any position) — it's specific enough that this corpus never uses it as a
  // rhetorical mid-lesson title. Every OTHER trigger word (exam trap, pitfall,
  // do not confuse, etc.) requires the TRAILING chunk, heading or body (3B
  // audit finding: a mid-lesson beat titled bare "Exam trap" taught two
  // genuinely new facts, not a recap — unconditional heading-matching wrongly
  // excluded it from conceptIdx the same way the earlier body-only bug did,
  // just via the heading instead of the body). A genuine trailing
  // "Common misconceptions and exam traps" block still matches either way.
  const chunkMisc = chunks.map((c, i) => {
    if (/misconception/i.test(c.heading) || /misconception/i.test(c.markdown)) return true;
    if (i !== chunks.length - 1) return false;
    return MISCONCEPTION_RE.test(c.heading) || MISCONCEPTION_RE.test(c.markdown);
  });
  // A multi-chunk worked example (audit S1/P1 #6): a beat also counts as "worked"
  // — for check-placement/skip-past purposes ONLY, NOT the user-facing badge
  // below, which stays strictly authored-marker-driven per S2 — when it directly
  // continues the immediately preceding worked-example beat and carries no clear
  // signal of a NEW concept: no heading of its own, the exact same heading
  // repeated (some lessons re-title every part identically), or a heading that
  // still names "example" without matching WORKED_RE's stricter phrase (real
  // corpus case, 3a2-t11-c: "Worked example: a simple permissive rung" ->
  // "The motor seal-in example" -> next concept). Forward pass: each chunk's
  // continuation status depends on the PRECEDING chunk's already-resolved status.
  const chunkWorked: boolean[] = [];
  chunks.forEach((c, i) => {
    if (chunkMisc[i]) { chunkWorked.push(false); return; }
    if (isWorkedExampleBeat(c)) { chunkWorked.push(true); return; }
    const continuesPriorWorkedExample =
      chunkWorked[i - 1] === true &&
      (c.heading === '' || c.heading === chunks[i - 1]!.heading || /example/i.test(c.heading));
    chunkWorked.push(continuesPriorWorkedExample);
  });
  const chunkConcept = chunks.map((c) => beatConceptKey(c.heading));
  const conceptIdx = chunks.map((_, i) => i).filter((i) => i > 0 && !chunkMisc[i]);
  const need = conceptIdx.length;

  // Normalize the question list — string[] (back-compat) or {id, conceptTag, difficultyValue}.
  const qs = questions.map((q) =>
    typeof q === 'string'
      ? { id: q, conceptTag: null as string | null, difficultyValue: null as number | null }
      : { id: q.id, conceptTag: q.conceptTag ?? null, difficultyValue: q.difficultyValue ?? null },
  );
  const conceptOf = new Map(qs.map((q) => [q.id, q.conceptTag]));
  // Default to a mid-range 3 (schema range 1-5) so untagged difficulty doesn't
  // skew a question to the very front or back of the progression below.
  const difficultyOf = new Map(qs.map((q) => [q.id, q.difficultyValue ?? 3]));

  // Chunk-aware question split. MASTERY is the CERTIFICATION gate — reserve it
  // FIRST (one allocation, no thin/rich branch), so a beat-heavy lesson can no
  // longer let per-beat checks starve the gate down to 2 questions (live report:
  // 3A1 "Elementary algebra", 18-question bank -> a 2-question mastery gate that
  // can't meaningfully certify). The old two-branch split gave checks priority
  // and left mastery = floor(total/8) on the "thin" branch (18 -> 2). Now:
  //   1. mastery = ~30% of the bank, bounded [MASTERY_MIN, MASTERY_TARGET], but
  //      never more than total-2 so a tiny bank still leaves >=2 for checks/practice;
  //   2. checks (core retrieval) take the next priority — one per concept beat,
  //      capped at what remains (on a beat-heavy lesson nChecks can now be < need
  //      BY DESIGN, because mastery was reserved first — that is not "under-questioned",
  //      see the underQuestioned flag below, which keys off the TOTAL bank);
  //   3. practice gets whatever is left.
  // Outcomes: total=18,need=16 -> 5/13/0; total=10,need=6 -> 3/6/1;
  //           total=6,need=4 -> 3/3/0; total=4 -> 2 mastery; total=3 -> 1 mastery.
  const MASTERY_MIN = 3; // never certify on fewer than 3 where the bank allows
  const MASTERY_TARGET = 6; // a full gate on a well-stocked objective
  const ids = qs.map((q) => q.id);
  const total = ids.length;
  let nChecks = 0;
  let nMastery = 0;
  let nPractice = 0;
  if (total > 0) {
    nMastery = Math.min(
      Math.max(1, total - 2),
      Math.max(MASTERY_MIN, Math.min(MASTERY_TARGET, Math.round(total * 0.3))),
    );
    const remaining = total - nMastery;
    nChecks = Math.min(need, remaining);
    nPractice = remaining - nChecks;
  }
  const masteryQuestionIds = ids.slice(0, nMastery);
  const practiceQuestionIds = ids.slice(nMastery, nMastery + nPractice);
  const checkIds = ids.slice(nMastery + nPractice);

  const intro = chunks[0];
  const hook = intro ? selectHook(intro.markdown) || intro.markdown.slice(0, 220) : '';

  // Place checks: FIRST by CONCEPT (a question whose conceptTag matches a concept
  // beat's key lands right after THAT beat — S3 engine half; this also makes the
  // wrong-answer "re-read {heading}" pointer correct by construction), THEN spread
  // any remaining (untagged) checks positionally across the still-open concept
  // beats. With no tags this reduces EXACTLY to the prior positional behaviour.
  const checkAt = new Map<number, string[]>();
  const remainingChecks: string[] = [];
  for (const qid of checkIds) {
    const tag = conceptOf.get(qid);
    if (tag) {
      // No `!checkAt.has(i)` guard here (audit finding): two questions can
      // legitimately share one concept tag (the same beat teaches both), and
      // checkAt's array shape already exists to hold more than one — the old
      // guard blocked the SECOND same-tag question from ever claiming its own
      // correct beat, silently stranding it in positional placement instead,
      // often far from the content it actually tests.
      const beat = conceptIdx.find((i) => chunkConcept[i] === tag);
      if (beat !== undefined) {
        checkAt.set(beat, [...(checkAt.get(beat) ?? []), qid]);
        continue;
      }
    }
    remainingChecks.push(qid);
  }
  // Difficulty progression (audit P1 #10): untagged checks land purely by
  // position with no regard to difficulty, so a hard application item can be
  // the very first thing a learner is quizzed on. Sort ascending BEFORE
  // positional placement so earlier slots skew easier and later ones harder —
  // concept-matched checks above are unaffected (their beat is fixed by tag).
  remainingChecks.sort((a, b) => (difficultyOf.get(a) ?? 3) - (difficultyOf.get(b) ?? 3));

  // A question is usually concept-tagged to the RULE beat it tests
  // ("Transposing factors…"), but the technique is actually DEMONSTRATED in a
  // separate "Worked example — …" beat immediately after it — often the exact
  // same problem the check then asks the learner to solve cold. Advance
  // concept-matched checks now, BEFORE the positional pass below claims
  // openBeats — otherwise an unrelated, arbitrarily-placed untagged check can
  // camp on the very worked-example beat a concept-matched check here needs,
  // blocking it via the collision guard and leaving it stuck on the bare rule.
  // Continuations FIRST (the anchor's own split-off ''-heading tail), THEN
  // worked examples — a check can need both hops in sequence: rule beat →
  // its '' continuation → the worked example that follows.
  advancePastContinuations(checkAt, chunks);
  advancePastWorkedExamples(checkAt, chunkWorked, chunks.length);

  const openBeats = conceptIdx.filter((i) => !checkAt.has(i));
  const placeN = Math.min(remainingChecks.length, openBeats.length);
  for (let k = 0; k < placeN; k++) {
    const slot = Math.floor((k * openBeats.length) / placeN + openBeats.length / (2 * placeN));
    const idx = openBeats[Math.min(openBeats.length - 1, slot)]!;
    if (!checkAt.has(idx)) checkAt.set(idx, [remainingChecks[k]!]);
  }
  let spare = remainingChecks.filter((id) => ![...checkAt.values()].flat().includes(id));
  for (const idx of openBeats) {
    if (spare.length === 0) break;
    if (!checkAt.has(idx)) {
      checkAt.set(idx, [spare[0]!]);
      spare = spare.slice(1);
    }
  }

  // Second pass of the same advancements, now that positional/spare placement
  // has run too. A positionally-placed (untagged) check can independently land
  // on a rule beat that happens to be followed by an as-yet-unclaimed worked-
  // example beat or by the beat's own '' continuation chunk — the first pass
  // above only ever sees concept-matched entries, so this catches everything else.
  advancePastContinuations(checkAt, chunks);
  advancePastWorkedExamples(checkAt, chunkWorked, chunks.length);

  const steps: LessonStep[] = [];
  let checkSeq = 0;
  chunks.forEach((c, i) => {
    steps.push({
      type: 'teach',
      id: slug(c.heading || `chunk-${i}`, i),
      heading: c.heading,
      markdown: c.markdown,
      workedExample: !chunkMisc[i] && isWorkedExampleBeat(c),
      misconceptions: chunkMisc[i]!,
    });
    const qids = checkAt.get(i);
    if (qids) {
      // Almost always one check per beat; occasionally two, when a check
      // advancing past a worked example (advancePastWorkedExamples above)
      // lands on a beat another check already claimed — both belong right
      // after the same demonstration, so both render, back to back.
      for (const qid of qids) {
        steps.push({
          type: 'check',
          id: `check-${checkSeq}`,
          questionId: qid,
          reteachHeading: nearestHeading(chunks, i, objectiveTitle),
        });
        checkSeq += 1;
      }
    }
  });

  return {
    // ORIENT renders the AUTHORED learning outcome (S4) when present + distinct from
    // the title; falls back to the title only when no outcome is authored.
    orient: { outcome: (opts?.outcome ?? '').trim() || objectiveTitle, hook },
    steps,
    practiceQuestionIds,
    masteryQuestionIds,
    sourceNote,
    // A THIN-BANK content signal, keyed off the TOTAL bank — NOT off nChecks.
    // Since mastery is now reserved first, nChecks can legitimately fall below
    // `need` on a beat-heavy lesson purely because we CHOSE to certify properly;
    // flagging on `nChecks < need` would mark every well-fed beat-heavy objective
    // as under-questioned. Instead flag only when the bank is genuinely too small
    // to supply BOTH the design check target (~75% of concept beats) AND a
    // minimum mastery gate — i.e. `total < ceil(need*0.75) + MASTERY_MIN`. This
    // stays true to the flag's purpose (a content-pipeline "author more questions"
    // signal) while a large bank whose checks were trimmed to fund mastery — like
    // the 18-question elementary-algebra lesson (13 checks, a 5-question gate) —
    // is correctly NOT flagged.
    underQuestioned: need > 0 && total < Math.ceil(need * 0.75) + MASTERY_MIN,
  };
}

export function teachChunkCount(flow: LessonFlow): number {
  return flow.steps.filter((s): s is TeachStep => s.type === 'teach').length;
}

/** The done card's chaining link: where the learner goes NEXT on their path. */
export interface NextObjectiveLink {
  objectiveId: string;
  title: string;
  href: string;
}

/** The structural slice of the learn map's path this helper needs (satisfied by
 *  buildLearningPath's LearningPath — no import, so no coupling to path.ts). */
interface PathLike {
  sections: ReadonlyArray<{
    objectives: ReadonlyArray<{
      objectiveId: string;
      title: string;
      /** Raw-mastery band ('solid' = mastered on the map). */
      band: string;
      servable: boolean;
    }>;
  }>;
}

/**
 * The learner's next objective AFTER `currentObjectiveId`, in the EXACT order
 * the learn map renders the path (buildLearningPath: papers grouped by code,
 * sections by sort order, objectives by sort order — the caller passes that
 * already-built path, so this can never disagree with the map).
 *
 * Preference: the first not-yet-mastered (raw band != 'solid') servable
 * objective after the current one; else the next servable objective in
 * sequence (revisiting a mastered one is still forward motion); else null —
 * end of the path, current objective not on it, or signed-out — and the done
 * card keeps its single "Back to your path" action. Non-servable objectives
 * are never offered: their lesson page is a "being prepared" dead end.
 */
export function nextObjectiveOnPath(
  path: PathLike,
  currentObjectiveId: string,
): NextObjectiveLink | null {
  const flat = path.sections.flatMap((s) => s.objectives);
  const idx = flat.findIndex((o) => o.objectiveId === currentObjectiveId);
  if (idx === -1) return null;
  const after = flat.slice(idx + 1);
  const pick =
    after.find((o) => o.servable && o.band !== 'solid') ??
    after.find((o) => o.servable) ??
    null;
  if (!pick) return null;
  return { objectiveId: pick.objectiveId, title: pick.title, href: `/learn/${pick.objectiveId}` };
}

/**
 * A FRESH mastery set for "Try the mastery check again". The original
 * masteryQuestionIds are a fixed slice at build time, so a naive retry replays
 * the exact questions whose answers + explanations were revealed seconds
 * earlier — a pass then measures short-term recall, not mastery. Draw a
 * different set whenever the objective's bank allows, preferring the least
 * recently exposed material:
 *
 *   1. servable bank questions the flow never surfaced at all (check questions
 *      that found no open beat are silently dropped from `steps` — they exist
 *      only in the caller's questionsById);
 *   2. flow questions not yet used as a MASTERY item this run — placed check
 *      questions first (seen longest ago, during teach), then guided practice;
 *   3. only when the bank is exhausted, reuse mastery items (original mastery
 *      order first, then anything else already used).
 *
 * Deterministic given its inputs — variation across attempts comes from
 * `usedMasteryIds` growing (the caller adds each attempt's set before drawing),
 * and the per-attempt option reshuffle (optionDisplayOrder attemptNonce)
 * handles order memorization when reuse is unavoidable. The draw size matches
 * the SERVABLE original mastery set, so the pass bar (a fixed share of the set)
 * stays comparable across attempts.
 */
export function drawMasteryRetrySet(
  flow: LessonFlow,
  servableIds: ReadonlySet<string>,
  usedMasteryIds: ReadonlySet<string>,
): string[] {
  const size = flow.masteryQuestionIds.filter((id) => servableIds.has(id)).length;
  if (size === 0) return [];
  const placedCheckIds = flow.steps
    .filter((s): s is CheckStep => s.type === 'check')
    .map((s) => s.questionId);
  const surfaced = new Set([
    ...flow.masteryQuestionIds,
    ...flow.practiceQuestionIds,
    ...placedCheckIds,
  ]);
  const drawn = new Set<string>();
  const out: string[] = [];
  const take = (ids: Iterable<string>) => {
    for (const id of ids) {
      if (out.length >= size) return;
      if (!servableIds.has(id) || drawn.has(id)) continue;
      drawn.add(id);
      out.push(id);
    }
  };
  // Tier 1 — never surfaced anywhere in the flow (and not already used as mastery).
  take([...servableIds].filter((id) => !surfaced.has(id) && !usedMasteryIds.has(id)));
  // Tier 2 — surfaced as checks/practice earlier in the lesson, never as mastery.
  take([...placedCheckIds, ...flow.practiceQuestionIds].filter((id) => !usedMasteryIds.has(id)));
  // Tier 3 — bank exhausted: reuse, original mastery set first.
  take(flow.masteryQuestionIds);
  take(usedMasteryIds);
  return out;
}
