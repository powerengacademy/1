/**
 * @module modules/tutor/kb-chunking (PURE — no IO)
 * Deterministic chunking of OUR OWN verified content into knowledge-base rows.
 *
 * IP rule (absolute, from the master blueprint): only content this platform
 * authored — lessons and question explanations — is ever chunked. Textbook or
 * third-party material must never pass through here.
 *
 * Strategy: split a lesson body on markdown H2/H3 boundaries (the authoring
 * unit), keep each chunk titled "Lesson — Section" so citations read like a
 * syllabus reference, fold tiny fragments into their predecessor, and split
 * oversized sections on paragraph boundaries. Token counts are the standard
 * ~4-chars/token approximation — good enough for retrieval budgeting.
 */

export interface KbChunkDraft {
  title: string;
  content: string;
  tokenCount: number;
  /** Stable content hash — ingestion skips unchanged chunks re-run to re-run. */
  checksum: string;
}

const TARGET_TOKENS = 700;
const MAX_TOKENS = 1000;
const MIN_TOKENS = 120;

export function approxTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** FNV-1a 32-bit — tiny, dependency-free, stable across runs/platforms. */
export function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

interface Section {
  heading: string;
  text: string;
}

/** Split a markdown body into H2/H3-headed sections (intro keeps the lesson title). */
function splitSections(lessonTitle: string, body: string): Section[] {
  const lines = body.split('\n');
  const sections: Section[] = [];
  let heading = lessonTitle;
  let buf: string[] = [];
  const flush = () => {
    const text = buf.join('\n').trim();
    if (text) sections.push({ heading, text });
    buf = [];
  };
  for (const line of lines) {
    const m = /^#{2,3}\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      flush();
      heading = m[1]!.trim();
    } else {
      buf.push(line);
    }
  }
  flush();
  return sections;
}

/** Greedy paragraph packing for a section too large to embed as one chunk. */
function splitOversize(text: string): string[] {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const parts: string[] = [];
  let current = '';
  for (const p of paragraphs) {
    const candidate = current ? `${current}\n\n${p}` : p;
    if (current && approxTokens(candidate) > TARGET_TOKENS) {
      parts.push(current);
      current = p;
    } else {
      current = candidate;
    }
  }
  if (current) parts.push(current);
  return parts;
}

/**
 * Chunk one lesson body. Returns drafts in document order; deterministic for
 * identical input (same titles, same checksums).
 */
export function chunkLessonBody(lessonTitle: string, body: string): KbChunkDraft[] {
  const trimmed = body.trim();
  if (!trimmed) return [];

  const drafts: KbChunkDraft[] = [];
  for (const section of splitSections(lessonTitle, trimmed)) {
    const title =
      section.heading === lessonTitle ? lessonTitle : `${lessonTitle} — ${section.heading}`;
    const pieces =
      approxTokens(section.text) > MAX_TOKENS ? splitOversize(section.text) : [section.text];
    for (let i = 0; i < pieces.length; i++) {
      const suffix = pieces.length > 1 ? ` (${i + 1}/${pieces.length})` : '';
      const content = pieces[i]!;
      // Fold a tiny fragment into the previous chunk rather than emitting a
      // low-signal row that pollutes similarity search.
      const prev = drafts[drafts.length - 1];
      if (prev && approxTokens(content) < MIN_TOKENS) {
        prev.content = `${prev.content}\n\n${section.heading === lessonTitle ? '' : `${section.heading}: `}${content}`.trim();
        prev.tokenCount = approxTokens(prev.content);
        prev.checksum = checksum(prev.content);
        continue;
      }
      drafts.push({
        title: `${title}${suffix}`,
        content,
        tokenCount: approxTokens(content),
        checksum: checksum(content),
      });
    }
  }
  return drafts;
}

/**
 * Does a source need re-indexing? True when the fresh drafts differ from what
 * is already stored (compared as checksum sets — order-independent).
 */
export function needsReindex(
  existingChecksums: ReadonlySet<string>,
  drafts: readonly KbChunkDraft[],
): boolean {
  const fresh = new Set(drafts.map((d) => d.checksum));
  if (fresh.size !== existingChecksums.size) return true;
  for (const c of fresh) if (!existingChecksums.has(c)) return true;
  return false;
}

/** One question explanation → one citation-ready chunk. */
export function chunkExplanation(stem: string, explanation: string): KbChunkDraft | null {
  const content = explanation.trim();
  if (!content) return null;
  const title = stem.replace(/\s+/g, ' ').trim().slice(0, 120);
  return { title, content, tokenCount: approxTokens(content), checksum: checksum(content) };
}
