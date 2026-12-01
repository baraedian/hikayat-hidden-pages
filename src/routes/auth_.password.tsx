import { useLanguage } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { metadata } from "@/lib/library";
import { Header, Footer } from "@/components/library/shell";
export const Route = createFileRoute("/auth_/password")({
  head: () =>
    metadata("تعيين كلمة المرور", "تعيين كلمة مرور حساب الإدارة بعد الدعوة أو الاستعادة."),
  component: Password,
});
function Password() {
  const { t, locale } = useLanguage();
  const [valid, setValid] = useState(false);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setValid(Boolean(data.session));
      setChecked(true);
    });
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setMessage(t("كلمتا المرور غير متطابقتين."));
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(
      error
        ? t("تعذّر تغيير كلمة المرور. افتح رابطًا جديدًا وحاول مرة أخرى.")
        : t("تم حفظ كلمة المرور."),
    );
    setDone(!error);
    setBusy(false);
  }
  return (
    <>
      <Header />
      <main className="auth-panel">
        <h1>{t("تعيين كلمة المرور")}</h1>
        {!checked ? (
          <p>{t("جارٍ التحقق من الرابط…")}</p>
        ) : !valid ? (
          <p className="notice">
            {t("الرابط غير صالح أو انتهت صلاحيته. اطلب رابط استعادة جديدًا من صفحة الدخول.")}
          </p>
        ) : done ? (
          <p className="notice">{t("تم حفظ كلمة المرور.")}</p>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <label className="form-field">
              {t("كلمة المرور الجديدة")}
              <input
                type="password"
                dir="ltr"
                required
                minLength={10}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="form-field">
              {t("تأكيد كلمة المرور")}
              <input
                type="password"
                dir="ltr"
                required
                minLength={10}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            {message && (
              <p role="alert" className="error-message">
                {message}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? t("جارٍ الحفظ…") : t("حفظ كلمة المرور")}
            </Button>
          </form>
        )}
        <Button asChild variant="link" className="mt-5">
          <Link to={done ? "/admin" : "/auth"}>
            {done ? t("الذهاب إلى الإدارة") : t("العودة إلى الدخول")}
          </Link>
        </Button>
      </main>
      <Footer />
    </>
  );
}
