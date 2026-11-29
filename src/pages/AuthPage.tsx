import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { Button, Card, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";

export default function AuthPage() {
  const { t } = useAppContext();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const result = mode === "signin"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (mode === "signup" && !result.data.session) {
        toast.success("Check your email to confirm your account.");
      } else navigate("/");
    } catch (error) { toast.error(error instanceof Error ? error.message : t("error")); }
    finally { setBusy(false); }
  };
  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) toast.error(error.message);
  };
  return <div className="grid min-h-[78vh] place-items-center">
    <Card className="w-full max-w-[430px] p-6 sm:p-8">
      <div className="mb-7 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#f0d38a] to-[#8b672a] text-xl font-black text-[#15110a]">♧</div><div><p className="text-xs font-black tracking-[.14em]">KINGSHOT COMMANDER</p><p className="text-[10px] tracking-[.18em] text-gold">LYNX WORKSPACE</p></div></div>
      <div className="mb-5 flex items-center gap-2 text-gold"><ShieldCheck size={17}/><span className="text-xs font-semibold">PRIVATE PLAYER WORKSPACE</span></div>
      <h2 className="text-2xl font-bold">{mode === "signin" ? t("welcome") : t("createWorkspace")}</h2>
      <p className="mb-6 mt-1 text-sm text-muted">{mode === "signin" ? "Sign in to manage your Kingshot accounts." : "Create a private workspace for your game data."}</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("email")}><Input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></Field>
        <Field label={t("password")}><Input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"/></Field>
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? t("loading") : mode === "signin" ? t("signIn") : t("signUp")}</Button>
      </form>
      <Button variant="secondary" className="mt-3 w-full" onClick={google}>{t("google")}</Button>
      <p className="mt-6 text-center text-sm text-muted">{mode === "signin" ? t("noAccount") : t("haveAccount")} <button className="font-semibold text-gold hover:underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? t("signUp") : t("signIn")}</button></p>
      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">Your game data is private to your authenticated account. No sample game values are preloaded.</p>
    </Card>
  </div>;
}