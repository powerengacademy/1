/**
 * @module modules/learning/lesson-hints
 * Answer-safe hint derivation + citation-aware explanation display for the
 * guided lesson runner. Pure string logic, no React — unit-tested directly.
 *
 * The old hint was blindly the explanation's first sentence. In the live bank
 * ~71% of explanations open with a bibliographic sentence ("Source: PanGlobal
 * Fourth Class Ch.1 …") — a useless hint — and ~23% of first sentences
 * substantially STATE the correct option, handing the answer out before the
 * attempt. A hint here must (a) never be a citation and (b) never restate the
 * correct option; when no sentence qualifies, there is NO hint (the runner
 * hides the affordance entirely rather than leak or waffle).
 */

/** Sentence split on terminal punctuation + whitespace. Extends the runner's
 *  historical `(?<=[.!?])\s` shape with an optional closing quote/bracket, so
 *  a quoted citation ("Source: '…protons.'") still ends its sentence. Decimal
 *  points (9.81) never split — no whitespace follows the period. */
function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?]['")\]]?)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Citation-SHAPED sentence: pure bibliography, safe to demote to a footnote.
 * Covers the corpus's real openers — "Source: PanGlobal …", "Source (Ch12
 * Objective 2, 'Atomic Mass'): …", "(Source: …)", "Reference: …", "Ref. …:".
 */
const CITATION_SENTENCE_RE = /^\(?\s*(source|reference|ref\.?|citation)\s*[:(]/i;

/**
 * Any sentence that LEANS on the source — "Source lists …", "Source defines an
 * isotope as '…'", "Source Table 8 …". Broader than CITATION_SENTENCE_RE: these
 * often quote the answer verbatim, so they are never offered as a hint, but they
 * can carry real teaching content, so the display reorder below leaves them in
 * place (only the strictly citation-shaped opener gets demoted).
 */
const SOURCE_OPENER_RE = /^\(?\s*(source|reference|ref\.?|citation)\b/i;

/** Words too common to signal that a sentence states the correct option. */
const STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'and', 'or', 'is', 'are',
  'was', 'were', 'be', 'been', 'being', 'it', 'its', 'as', 'by', 'for', 'with',
  'that', 'this', 'these', 'those', 'from', 'into', 'than', 'then', 'when',
  'which', 'their', 'there', 'has', 'have', 'had', 'not', 'no', 'but', 'if',
  'so', 'all', 'any', 'can', 'will', 'would', 'should', 'may', 'might', 'must',
  'more', 'most', 'less', 'each', 'both', 'per', 'between', 'during', 'through',
  'over', 'under', 'above', 'below', 'up', 'down', 'out', 'off', 'about',
  'because', 'while', 'where', 'what', 'who', 'how', 'why', 'also', 'only',
  'same', 'such', 'too', 'they', 'them', 'we', 'you', 'your', 'our', 'us',
  'he', 'she', 'his', 'her', 'him', 'do', 'does', 'did', 'done',
]);

/** Lowercased alphanumeric tokens minus stopwords — the "content words". */
function contentTokens(text: string): Set<string> {
  const raw = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(raw.filter((t) => !STOPWORDS.has(t)));
}

/** Share of the OPTION's content words that also appear in the candidate — the
 *  leak metric: high overlap means the sentence substantially states the option. */
const MAX_OPTION_OVERLAP = 0.6;

function statesOption(candidate: string, optionTokens: ReadonlySet<string>): boolean {
  if (optionTokens.size === 0) return false;
  const cand = contentTokens(candidate);
  let hits = 0;
  for (const t of optionTokens) if (cand.has(t)) hits += 1;
  return hits / optionTokens.size > MAX_OPTION_OVERLAP;
}

/**
 * The first ANSWER-SAFE sentence of `explanation`, or null when none exists
 * (the caller hides the hint affordance — no hint beats a leak or a citation).
 * Safe = not a source-leaning sentence AND content-word overlap with the
 * correct option's text stays at or below MAX_OPTION_OVERLAP.
 */
export function safeHint(explanation: string, correctOptionText: string): string | null {
  const optionTokens = contentTokens(correctOptionText);
  for (const sentence of splitSentences(explanation)) {
    if (SOURCE_OPENER_RE.test(sentence)) continue;
    if (statesOption(sentence, optionTokens)) continue;
    return sentence;
  }
  return null;
}

/**
 * Split a leading run of citation-shaped sentence(s) off `explanation` so the
 * display can lead with the actual teaching and keep the citation as a smaller
 * TRAILING footnote (visible for trust, just not first). An explanation that is
 * ONLY a citation stays whole as the body — never an empty explanation.
 */
export function splitLeadingCitation(explanation: string): {
  body: string;
  citation: string | null;
} {
  const sentences = splitSentences(explanation);
  let i = 0;
  while (i < sentences.length && CITATION_SENTENCE_RE.test(sentences[i]!)) i += 1;
  if (i === 0 || i >= sentences.length) return { body: explanation, citation: null };
  return {
    body: sentences.slice(i).join(' '),
    citation: sentences.slice(0, i).join(' '),
  };
}
