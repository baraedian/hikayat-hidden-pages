/** Cache-bust the original object, without resizing, re-encoding, or changing its signature. */
export function freshCoverUrl(signedUrl: string, revision: string): string {
  const url = new URL(signedUrl);
  url.searchParams.set("cover-revision", revision);
  return url.toString();
}
