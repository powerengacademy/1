import { describe, it, expect } from 'vitest';
import {
  isMdxFile,
  isPublished,
  parsePost,
  slugFromFilename,
  sortPostsByDateDesc,
  type BlogPost,
} from '../blog-utils';

const RAW = `---
title: Sample Post
description: A short description.
date: '2026-03-01'
author: The Chief
tags:
  - sopeec
  - study
---

# Hello

Body content here.
`;

describe('blog: filename helpers', () => {
  it('isMdxFile matches .mdx and .md case-insensitively', () => {
    expect(isMdxFile('a.mdx')).toBe(true);
    expect(isMdxFile('a.MD')).toBe(true);
    expect(isMdxFile('a.txt')).toBe(false);
    expect(isMdxFile('a')).toBe(false);
  });

  it('slugFromFilename strips the extension', () => {
    expect(slugFromFilename('how-to-study.mdx')).toBe('how-to-study');
    expect(slugFromFilename('career.md')).toBe('career');
  });
});

describe('blog: parsePost', () => {
  it('parses frontmatter, defaults, and body', () => {
    const post = parsePost('sample-post', RAW);
    expect(post.slug).toBe('sample-post');
    expect(post.frontmatter.title).toBe('Sample Post');
    expect(post.frontmatter.tags).toEqual(['sopeec', 'study']);
    expect(post.frontmatter.locale).toBe('en'); // default applied
    expect(post.frontmatter.draft).toBe(false); // default applied
    expect(post.content).toContain('Body content here.');
  });

  it('throws on invalid frontmatter (missing required title)', () => {
    const bad = `---\ndescription: no title\ndate: '2026-01-01'\n---\nbody`;
    expect(() => parsePost('bad', bad)).toThrow();
  });

  it('throws on a malformed date', () => {
    const bad = `---\ntitle: T\ndescription: D\ndate: 'March 1 2026'\n---\nbody`;
    expect(() => parsePost('bad', bad)).toThrow();
  });
});

function post(slug: string, date: string, title = slug, draft = false): BlogPost {
  return {
    slug,
    content: '',
    frontmatter: {
      title,
      description: 'd',
      date,
      author: 'The Chief',
      tags: [],
      locale: 'en',
      draft,
    },
  };
}

describe('blog: sorting + publishing', () => {
  it('sortPostsByDateDesc orders newest first, ties by title', () => {
    const sorted = sortPostsByDateDesc([
      post('old', '2026-01-01'),
      post('newest', '2026-05-01'),
      post('mid-b', '2026-03-01', 'B'),
      post('mid-a', '2026-03-01', 'A'),
    ]);
    expect(sorted.map((p) => p.slug)).toEqual(['newest', 'mid-a', 'mid-b', 'old']);
  });

  it('isPublished hides drafts only in production', () => {
    const draft = post('d', '2026-01-01', 'D', true);
    const live = post('l', '2026-01-01', 'L', false);
    expect(isPublished(draft, false)).toBe(false); // prod hides draft
    expect(isPublished(draft, true)).toBe(true); // dev shows draft
    expect(isPublished(live, false)).toBe(true);
  });
});
