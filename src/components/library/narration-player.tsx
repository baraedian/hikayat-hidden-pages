import { useEffect, useRef, useState } from "react";
import { Pause, Play, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { audioTime } from "@/lib/narration";

// Mounted once per narration, outside the keyed page spread. Fetch the private
// file only after Play, so 60-second signed URLs never interrupt long listening.
export function NarrationPlayer({ path }: { path: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const objectUrl = useRef<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      controller.current?.abort();
      audio?.pause();
      if (audio) {
        audio.removeAttribute("src");
        audio.load();
      }
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    };
  }, []);

  async function toggle() {
    const audio = audioRef.current;
    if (!audio || loading) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setError("");
    setLoading(true);
    const abort = new AbortController();
    controller.current = abort;
    try {
      if (!objectUrl.current) {
        const { data, error: signingError } = await supabase.storage
          .from("story-media")
          .createSignedUrl(path, 60);
        if (abort.signal.aborted) return;
        if (signingError || !data) throw new Error("Signing failed");
        const response = await fetch(data.signedUrl, { signal: abort.signal });
        if (!response.ok) throw new Error("Download failed");
        const blob = await response.blob();
        if (abort.signal.aborted) return;
        objectUrl.current = URL.createObjectURL(blob);
        audio.src = objectUrl.current;
        audio.load();
      }
      await audio.play();
    } catch {
      if (!abort.signal.aborted) {
        setError("تعذّر تشغيل التسجيل. اضغط تشغيل للمحاولة مجددًا.");
        if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
        objectUrl.current = null;
        audio.removeAttribute("src");
        setPlaying(false);
      }
    } finally {
      if (!abort.signal.aborted) setLoading(false);
    }
  }

  return (
    <section className="narration-player" dir="rtl" lang="ar" aria-label="استمع إلى القصة">
      <div className="narration-heading">استمع إلى القصة</div>
      <div className="narration-controls">
        <Button
          size="icon"
          onClick={() => void toggle()}
          disabled={loading}
          aria-label={playing ? "إيقاف التسجيل مؤقتًا" : "تشغيل التسجيل"}
          title={playing ? "إيقاف التسجيل مؤقتًا" : "تشغيل التسجيل"}
        >
          {loading ? <LoaderCircle className="animate-spin" /> : playing ? <Pause /> : <Play />}
        </Button>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(elapsed, duration || 0)}
          disabled={!duration || loading}
          dir="ltr"
          aria-label="موضع التسجيل الصوتي"
          aria-valuetext={`${audioTime(elapsed)} من ${audioTime(duration)}`}
          onChange={(event) => {
            const audio = audioRef.current;
            if (!audio) return;
            audio.currentTime = Number(event.target.value);
            setElapsed(audio.currentTime);
          }}
        />
        <span className="narration-time" dir="ltr" aria-label="الوقت المنقضي والمدة الكاملة">
          {audioTime(elapsed)} / {audioTime(duration)}
        </span>
      </div>
      {loading && (
        <p className="text-sm text-muted-foreground" role="status">
          جارٍ تحميل التسجيل…
        </p>
      )}
      {error && (
        <p className="error-message text-sm" role="alert">
          {error}
        </p>
      )}
      <audio
        ref={audioRef}
        preload="none"
        aria-label="التسجيل الصوتي للقصة"
        onLoadedMetadata={(event) => {
          const value = event.currentTarget.duration;
          setDuration(Number.isFinite(value) ? value : 0);
        }}
        onTimeUpdate={(event) => setElapsed(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setLoading(false);
          setError("تعذّر تشغيل التسجيل. اضغط تشغيل للمحاولة مجددًا.");
          if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
          objectUrl.current = null;
        }}
      />
    </section>
  );
}
