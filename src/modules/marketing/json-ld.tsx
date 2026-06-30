import * as React from 'react';

/**
 * JsonLd — renders a schema.org structured-data object as a
 * <script type="application/ld+json"> tag. Server component. The payload is
 * serialised with a `<` escape to avoid breaking out of the script element.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
  );
}
