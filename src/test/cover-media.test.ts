import { describe, expect, it } from "vitest";
import { freshCoverUrl } from "@/lib/cover-media";

describe("Original cover delivery", () => {
  const original =
    "https://media.example.org/storage/v1/object/sign/story-media/story/cover.webp?token=test-signature";

  it("keeps the original WebP object and signed access without lossy transforms", () => {
    const url = new URL(freshCoverUrl(original, "revision-1"));
    expect(url.pathname).toBe("/storage/v1/object/sign/story-media/story/cover.webp");
    expect(url.searchParams.get("token")).toBe("test-signature");
    expect([...url.searchParams.keys()].sort()).toEqual(["cover-revision", "token"]);
  });

  it("bypasses a stale cover cache when a fresh signed cover is returned", () => {
    const first = freshCoverUrl(original, "revision-1");
    const replacement = freshCoverUrl(first, "revision-2");
    expect(replacement).not.toBe(first);
    expect(new URL(replacement).searchParams.getAll("cover-revision")).toEqual(["revision-2"]);
    expect(new URL(replacement).searchParams.get("token")).toBe("test-signature");
  });
});
