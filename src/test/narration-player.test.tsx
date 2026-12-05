import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { NarrationPlayer } from "@/components/library/narration-player";

const signing = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ createSignedUrl: signing }) } },
}));
let play: ReturnType<typeof vi.spyOn>;
let pause: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  signing.mockReset();
  signing.mockResolvedValue({ data: { signedUrl: "https://example.test/narration" }, error: null });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["audio"]) }),
  );
  URL.createObjectURL = vi.fn().mockReturnValue("blob:local-narration");
  URL.revokeObjectURL = vi.fn();
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (
    this: HTMLMediaElement,
  ) {
    fireEvent.play(this);
  });
  pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    fireEvent.pause(this);
  });
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe("Narration lifecycle", () => {
  it("never downloads or plays automatically", () => {
    render(<NarrationPlayer path="story/narration.mp3" />);
    expect(signing).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
  });
  it("plays on request using a fresh short-lived signed URL and a stable local file", async () => {
    render(<NarrationPlayer path="story/narration.mp3" />);
    fireEvent.click(screen.getByRole("button", { name: "تشغيل التسجيل" }));
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    expect(signing).toHaveBeenCalledWith("story/narration.mp3", 60);
    expect(document.querySelector("audio")?.src).toBe("blob:local-narration");
  });
  it("retains playback and the same audio element during page and text rerenders", async () => {
    const { rerender } = render(<NarrationPlayer path="story/narration.mp3" />);
    fireEvent.click(screen.getByRole("button", { name: "تشغيل التسجيل" }));
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    const audio = document.querySelector("audio");
    if (!audio) throw new Error("Missing audio");
    audio.currentTime = 23;
    rerender(<NarrationPlayer path="story/narration.mp3" />);
    expect(document.querySelector("audio")).toBe(audio);
    expect(audio.currentTime).toBe(23);
    expect(pause).not.toHaveBeenCalled();
    expect(signing).toHaveBeenCalledTimes(1);
  });
  it("stops and releases narration when leaving the reader", async () => {
    const { unmount } = render(<NarrationPlayer path="story/narration.mp3" />);
    fireEvent.click(screen.getByRole("button", { name: "تشغيل التسجيل" }));
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    unmount();
    expect(pause).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:local-narration");
  });
  it("allows retry after a failed download without claiming playback started", async () => {
    signing.mockResolvedValueOnce({ data: null, error: { message: "Unavailable" } });
    render(<NarrationPlayer path="story/narration.mp3" />);
    fireEvent.click(screen.getByRole("button", { name: "تشغيل التسجيل" }));
    await screen.findByRole("alert");
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "تشغيل التسجيل" }));
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  });
});
