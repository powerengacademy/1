'use client';

import * as React from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Button, Callout } from '@/components/ui';
import { rehypeTechnicalText } from '@/lib/technical-text';
import type { LessonFlow } from '../lesson-flow';

interface LessonReaderProps {
  objectiveId: string;
  objectiveTitle: string;
  flow: LessonFlow;
  /** Minutes estimated for this lesson, used in the meta line. */
  estMinutes?: number;
}

/**
 * LessonReader — the long-form reading view (Part 7.2 of the spec). Renders the
 * full lesson as one scrollable reading experience: the oriented outcome callout,
 * then each teach beat in sequence, then a reading-is-the-easy-part CTA that
 * routes back to the guided mastery check.
 *
 * This is the mode for a learner who wants to read through before doing the
 * checks, skim before an exam, or review a mastered objective quickly. The
 * end-of-read CTA enforces the testing effect guardrail — reading alone won't
 * advance mastery.
 */
export function LessonReader({
  objectiveId,
  objectiveTitle,
  flow,
  estMinutes,
}: LessonReaderProps) {
  const teachSteps = flow.steps.filter((s): s is (typeof flow.steps)[number] & { type: 'teach' } =>
    s.type === 'teach',
  );

  return (
    <article className="flex flex-col gap-8 max-w-prose">
      {/* Reading mode label */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-label uppercase tracking-label text-accent">
          Reading view
        </span>
        {estMinutes && (
          <span className="font-mono text-label text-text-muted">· ~{estMinutes}-min read</span>
        )}
      </div>

      {/* The objective title — the page heading (restores the h1 in Read mode). */}
      <h1 className="font-serif text-display-2 font-semibold text-text">{objectiveTitle}</h1>

      {/* Orient — the authored outcome as an info callout */}
      {(flow.orient.hook || flow.orient.outcome) && (
        <Callout tone="info">
          {flow.orient.hook && (
            <p className="font-semibold text-text">{flow.orient.hook}</p>
          )}
          {flow.orient.outcome && (
            <p className="mt-1 text-body text-text-secondary">
              <span className="font-semibold">By the end:</span> {flow.orient.outcome}
            </p>
          )}
        </Callout>
      )}

      {/* Lesson body — each teach step in reading order */}
      <div className="flex flex-col gap-10">
        {teachSteps.map((step) => (
          <section key={step.id} className="flex flex-col gap-3">
            {step.heading && (
              <h2 className="font-serif text-h3 font-semibold text-text">{step.heading}</h2>
            )}
            <MarkdownBody text={step.markdown} />
          </section>
        ))}
      </div>

      {/* End-of-read CTA — the testing-effect guardrail */}
      <div className="rounded-2xl border border-border bg-surface-1 p-6 flex flex-col gap-3">
        <p className="font-serif text-card-h3 font-semibold text-text">
          Reading&apos;s the easy part — prove you&apos;ve got it.
        </p>
        <p className="text-body text-text-secondary">
          The guided mastery check tests you on what you just read — which is what actually
          makes it stick.
        </p>
        <Button asChild size="lg" className="self-start">
          {/* Jumps straight to guided practice (skipping the re-teach beats just
              read here) rather than back to the very start of the lesson — see
              lesson-runner.tsx's `jumpToPhase` handling. Practice, not mastery,
              is the honest destination: this reader has done zero retrieval
              practice yet, so landing on the no-hints mastery check with no
              scaffolding first would skip the fade-of-support the rest of the
              lesson is built on. */}
          <Link href={`/learn/${objectiveId}?jump=practice`}>Prove it →</Link>
        </Button>
      </div>
    </article>
  );
}

/** Shared markdown renderer for reading mode — same components as the lesson runner. */
function MarkdownBody({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 text-body-lg leading-relaxed text-text">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        // Typographic pass AFTER KaTeX (authored $…$ math untouched) — plain
        // calc chains, carets and units in prose get real glyphs.
        rehypePlugins={[rehypeKatex, rehypeTechnicalText]}
        components={{
          p: ({ children }) => <p>{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-text">{children}</strong>
          ),
          code: ({ children }) => (
            <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.9em] text-accent-hover">
              {children}
            </code>
          ),
          ul: ({ children }) => (
            <ul className="flex flex-col gap-1.5 pl-5 [&>li]:list-disc">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="flex flex-col gap-1.5 pl-5 [&>li]:list-decimal">{children}</ol>
          ),
          li: ({ children }) => <li className="marker:text-text-muted">{children}</li>,
          h3: ({ children }) => (
            <h3 className="font-serif text-h3 font-semibold text-text">{children}</h3>
          ),
          a: ({ children, href }) => (
            <a href={href} className="text-accent underline-offset-2 hover:underline">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-body">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-border">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 text-left font-semibold text-text">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-t border-border/60 px-3 py-2 align-top text-text-secondary">
              {children}
            </td>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
