/**
 * Only same-site paths survive as a post-auth destination: "/x" yes; "//evil.com",
 * "/\evil.com" and absolute URLs no (each would turn login into an open redirect).
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  return raw;
}
