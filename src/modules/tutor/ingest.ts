import 'server-only';

import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { embedTexts, isEmbeddingConfigured } from './embeddings';
import { chunkLessonBody, needsReindex, type KbChunkDraft } from './kb-chunking';

/**
 * Knowledge-base ingestion — turns OUR published lessons into the Chief's
 * grounding (kb_chunks + pgvector). Service-role writes; caller MUST be
 * admin-gated (see modules/admin/actions.reindexKnowledgeBase).
 *
 * IP rule (absolute): only content this platform authored is ingested. No
 * textbook or third-party material may ever pass through this pipeline.
 *
 * Idempotent: each lesson's chunks carry content checksums; an unchanged
 * lesson is skipped without an embedding call, a changed one is atomically
 * replaced (delete-then-insert per source). Fails loud per guard (missing
 * service role / embedding key) so the admin sees WHY nothing happened.
 */

export interface IngestResult {
  ok: boolean;
  reason?: string;
  lessonsScanned: number;
  lessonsReindexed: number;
  lessonsUnchanged: number;
  chunksWritten: number;
}

interface LessonRow {
  id: string;
  title: string;
  body: string | null;
  topic_id: string | null;
  slug: string | null;
}

export async function ingestLessonsToKb(): Promise<IngestResult> {
  const empty = { lessonsScanned: 0, lessonsReindexed: 0, lessonsUnchanged: 0, chunksWritten: 0 };
  if (!isAdminConfigured()) {
    return { ok: false, reason: 'Service-role key unconfigured — cannot write kb_chunks.', ...empty };
  }
  if (!isEmbeddingConfigured()) {
    return {
      ok: false,
      reason:
        'No embedding key set (OPENAI_API_KEY or VOYAGE_API_KEY) — grounding cannot be built yet.',
      ...empty,
    };
  }

  const admin = createAdminClient();

  // Published lessons only — the draft set never reaches the Chief.
  const { data: lessonRows, error: lessonsError } = await admin
    .from('lessons')
    .select('id, title, body, topic_id, slug')
    .eq('status', 'published');
  if (lessonsError) {
    return { ok: false, reason: `Could not read lessons: ${lessonsError.message}`, ...empty };
  }
  const lessons = (lessonRows ?? []) as LessonRow[];

  // topic → course resolution so course-filtered retrieval can see these rows.
  const { data: topicRows } = await admin.from('topics').select('id, course_id');
  const topicCourse = new Map<string, string | null>(
    ((topicRows ?? []) as Array<{ id: string; course_id: string | null }>).map((t) => [
      t.id,
      t.course_id,
    ]),
  );

  // Existing checksums per lesson (source_type=lesson) for the skip-unchanged diff.
  const { data: existingRows } = await admin
    .from('kb_chunks')
    .select('source_id, checksum')
    .eq('source_type', 'lesson');
  const existing = new Map<string, Set<string>>();
  for (const row of (existingRows ?? []) as Array<{ source_id: string | null; checksum: string | null }>) {
    if (!row.source_id || !row.checksum) continue;
    const set = existing.get(row.source_id) ?? new Set<string>();
    set.add(row.checksum);
    existing.set(row.source_id, set);
  }

  let lessonsReindexed = 0;
  let lessonsUnchanged = 0;
  let chunksWritten = 0;

  for (const lesson of lessons) {
    const drafts = chunkLessonBody(lesson.title, lesson.body ?? '');
    if (drafts.length === 0) continue;

    const known = existing.get(lesson.id) ?? new Set<string>();
    if (!needsReindex(known, drafts)) {
      lessonsUnchanged += 1;
      continue;
    }

    const vectors = await embedTexts(drafts.map((d: KbChunkDraft) => d.content));

    // Atomic-enough replace: stale rows out first so retrieval never mixes
    // old and new content for one lesson.
    const { error: delError } = await admin
      .from('kb_chunks')
      .delete()
      .eq('source_type', 'lesson')
      .eq('source_id', lesson.id);
    if (delError) {
      return {
        ok: false,
        reason: `Failed clearing stale chunks for lesson ${lesson.slug ?? lesson.id}: ${delError.message}`,
        lessonsScanned: lessons.length,
        lessonsReindexed,
        lessonsUnchanged,
        chunksWritten,
      };
    }

    const rows = drafts.map((d, i) => ({
      source_type: 'lesson' as const,
      source_id: lesson.id,
      topic_id: lesson.topic_id,
      course_id: lesson.topic_id ? (topicCourse.get(lesson.topic_id) ?? null) : null,
      title: d.title,
      content: d.content,
      token_count: d.tokenCount,
      checksum: d.checksum,
      // pgvector over PostgREST takes the '[x,y,...]' literal form.
      embedding: JSON.stringify(vectors[i]),
      metadata: { lessonSlug: lesson.slug },
    }));
    const { error: insError } = await admin.from('kb_chunks').insert(rows);
    if (insError) {
      return {
        ok: false,
        reason: `Failed inserting chunks for lesson ${lesson.slug ?? lesson.id}: ${insError.message}`,
        lessonsScanned: lessons.length,
        lessonsReindexed,
        lessonsUnchanged,
        chunksWritten,
      };
    }
    lessonsReindexed += 1;
    chunksWritten += rows.length;
  }

  return {
    ok: true,
    lessonsScanned: lessons.length,
    lessonsReindexed,
    lessonsUnchanged,
    chunksWritten,
  };
}
