'use client';

import * as React from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  Badge,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import type { PaperGroup, SyllabusNode } from '../syllabus';
import { countLessons, countTopics, formatWeight } from '../syllabus';
import { TIER_LABELS } from '../labels';
import { PAPER_META, type PaperCode } from '@/contracts';

/**
 * SyllabusTree — renders the SOPEEC syllabus as nested Accordions, one section
 * per paper, with exam-weighting badges and links to published lessons.
 * Progressive disclosure (CLAUDE.md §3 Cognitive Load Theory): top-level papers
 * are open by default; deeper units expand on demand. Client component (Radix
 * Accordion needs interactivity).
 */
export interface SyllabusTreeProps {
  groups: PaperGroup[];
  courseSlug: string;
}

export function SyllabusTree({ groups, courseSlug }: SyllabusTreeProps) {
  const defaultOpen = groups
    .map((g) => g.paper?.id ?? 'general')
    .slice(0, Math.min(groups.length, 3));

  return (
    <Accordion type="multiple" defaultValue={defaultOpen} className="flex flex-col gap-3">
      {groups.map((group) => {
        const key = group.paper?.id ?? 'general';
        const weightLabel = formatWeight(
          group.paper?.examWeight ?? (group.weight > 0 ? group.weight : null),
        );
        const topicCount = countTopics(group.topics);
        const lessonCount = countLessons(group.topics);
        return (
          <AccordionItem key={key} value={key}>
            <AccordionTrigger>
              <span className="flex flex-1 flex-wrap items-center gap-2">
                {group.paper?.code && (
                  <Badge tone="amber" mono>
                    {group.paper.code}
                  </Badge>
                )}
                <span>
                  {/* Prefer PAPER_META subject (always up-to-date) over DB title when code matches */}
                  {group.paper?.code && PAPER_META[group.paper.code as PaperCode]
                    ? PAPER_META[group.paper.code as PaperCode].subject
                    : (group.paper?.title ?? 'General objectives')}
                </span>
                {weightLabel && (
                  <Badge tone="neutral" className="ml-auto">
                    {weightLabel} of exam
                  </Badge>
                )}
              </span>
            </AccordionTrigger>
            <AccordionContent>
              {group.paper?.description && (
                <p className="mb-3 text-body text-text-secondary">{group.paper.description}</p>
              )}
              <p className="mb-3 font-mono text-xs text-text-muted">
                {topicCount}{' '}
                {(topicCount === 1
                  ? TIER_LABELS.objective.one
                  : TIER_LABELS.objective.many
                ).toLowerCase()}
                {lessonCount > 0 && ` · ${lessonCount} lesson${lessonCount === 1 ? '' : 's'}`}
              </p>
              {group.topics.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {group.topics.map((node) => (
                    <TopicRow key={node.topic.id} node={node} courseSlug={courseSlug} />
                  ))}
                </ul>
              ) : (
                <p className="text-body text-text-muted">Objectives coming soon.</p>
              )}
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

function TopicRow({ node, courseSlug }: { node: SyllabusNode; courseSlug: string }) {
  const weightLabel = formatWeight(node.topic.weight);
  return (
    <li>
      <div
        className={cn(
          'flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md py-1.5',
          node.depth > 0 && 'border-l border-border',
        )}
        style={node.depth > 0 ? { paddingLeft: `${node.depth * 14}px` } : undefined}
      >
        <span className="font-saira text-sm font-medium text-text">{node.topic.title}</span>
        {weightLabel && (
          <span className="font-mono text-[11px] text-text-muted">{weightLabel}</span>
        )}
      </div>
      {node.topic.description && (
        <p
          className="mb-1 text-xs text-text-secondary"
          style={node.depth > 0 ? { paddingLeft: `${node.depth * 14}px` } : undefined}
        >
          {node.topic.description}
        </p>
      )}
      {node.lessons.length > 0 && (
        <ul
          className="mb-1 flex flex-col gap-0.5"
          style={{ paddingLeft: `${(node.depth + 1) * 14}px` }}
        >
          {node.lessons.map((lesson) => (
            <li key={lesson.id}>
              <Link
                href={`/courses/${courseSlug}/lessons/${lesson.slug}`}
                className="inline-flex items-center gap-1.5 text-sm text-text-secondary transition-colors duration-fast hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                <FileText size={13} aria-hidden="true" className="flex-none text-text-muted" />
                <span>{lesson.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {node.children.length > 0 && (
        <ul className="flex flex-col gap-1">
          {node.children.map((child) => (
            <TopicRow key={child.topic.id} node={child} courseSlug={courseSlug} />
          ))}
        </ul>
      )}
    </li>
  );
}
