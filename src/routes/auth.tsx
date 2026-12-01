import { useLanguage } from "@/lib/i18n";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, ArrowRight, LockKeyhole } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { metadata } from "@/lib/library";
import { Header, Footer } from "@/components/library/shell";
export const Route = createFileRoute("/auth")({
  head: () => metadata("دخول الإدارة", "دخول آمن للمسؤولين عن مكتبة مغامرات إيدير."),
  component: Auth,
});
function Auth() {
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (reset) {
        const result = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/password`,
        });
        if (result.error) throw result.error;
        setMessage(t("إذا كان البريد مرتبطًا بحساب، فستصلك رسالة لاستعادة كلمة المرور."));
      } else {
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        await navigate({ to: "/admin" });
      }
    } catch {
      setError(
        reset
          ? t("تعذّر إرسال الرسالة. حاول لاحقًا.")
          : t("تعذّر الدخول. تحقّق من البريد وكلمة المرور."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main className="auth-panel">
        <LockKeyhole className="size-7 text-link mb-5" />
        <h1>{reset ? t("استعادة كلمة المرور") : t("أهلًا بصانع الحكايات")}</h1>
        <p className="text-sm text-muted-foreground leading-7 mb-7">
          {reset
            ? t("أدخل البريد المرتبط بحساب الإدارة.")
            : t("دخول خاص لإدارة القصص والرسوم. لا يحتاج القرّاء إلى حساب.")}
        </p>
        <form onSubmit={submit} className="space-y-5">
          <label className="form-field">
            {t("البريد الإلكتروني")}
            <input
              type="email"
              dir="ltr"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {!reset && (
            <label className="form-field">
              {t("كلمة المرور")}
              <input
                type="password"
                dir="ltr"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="notice">
              {message}
            </p>
          )}
          <Button type="submit" disabled={busy} className="w-full">
            {reset ? <Mail /> : <LockKeyhole />}
            {busy ? t("لحظة من فضلك…") : reset ? t("إرسال رابط الاستعادة") : t("دخول الإدارة")}
          </Button>
        </form>
        <Button
          variant="link"
          className="mt-3"
          onClick={() => {
            setReset(!reset);
            setError("");
            setMessage("");
          }}
        >
          {reset ? t("العودة إلى الدخول") : t("نسيت كلمة المرور؟")}
        </Button>
        <p className="text-xs text-muted-foreground mt-5 leading-7">
          {t("حسابات الإدارة متاحة بالدعوة فقط.")}
        </p>
        <Button asChild variant="ghost" className="mt-5">
          <Link to="/$lang" params={{ lang: locale }}>
            <ArrowRight />
            {t("العودة إلى المكتبة")}
          </Link>
        </Button>
      </main>
      <Footer />
    </>
  );
}
