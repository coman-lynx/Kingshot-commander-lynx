import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { Button, Card, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";

const passwordPolicy=(value:string)=>value.length>=12&&/[a-z]/.test(value)&&/[A-Z]/.test(value)&&/[0-9]/.test(value)&&value.split("").some(ch=>!/[A-Za-z0-9]/.test(ch)&&ch.trim()!=="");

export default function AuthPage() {
  const { t, language } = useAppContext();
  const ar=language==="ar";
  const [mode, setMode] = useState<"signin"|"signup"|"forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      if(mode==="forgot"){
        const redirectTo=window.location.origin+import.meta.env.BASE_URL+"reset-password";
        const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo});
        if(error)throw error;
        toast.success(ar?"تم إرسال رابط استعادة كلمة المرور إذا كان البريد مسجلًا.":"If this email is registered, a password reset link has been sent.");
        return;
      }
      if(mode==="signup"&&!passwordPolicy(password)){
        throw new Error(ar?"كلمة المرور يجب أن تكون 12 حرفًا على الأقل وتحتوي على حرف كبير وصغير ورقم ورمز.":"Use at least 12 characters with uppercase, lowercase, a number and a symbol.");
      }
      const result = mode === "signin"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL } });
      if (result.error) throw result.error;
      if (mode === "signup" && !result.data.session) toast.success(t("emailConfirm"));
    } catch (error) { toast.error(error instanceof Error ? error.message : t("error")); }
    finally { setBusy(false); }
  };
  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + import.meta.env.BASE_URL } });
    if (error) toast.error(error.message);
  };
  return <div className="grid min-h-[78vh] place-items-center">
    <Card className="w-full max-w-[430px] p-6 sm:p-8">
      <div className="mb-7 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#f0d38a] to-[#8b672a] text-xl font-black text-[#15110a]">♧</div><div><p className="text-xs font-black tracking-[.14em]">KINGSHOT LYNX</p><p className="text-[10px] tracking-[.18em] text-gold">COMMAND CENTER</p></div></div>
      <div className="mb-5 flex items-center gap-2 text-gold"><ShieldCheck size={17}/><span className="text-xs font-semibold">{t("privateWorkspace")}</span></div>
      <h2 className="text-2xl font-bold">{mode==="signin"?t("welcome"):mode==="signup"?t("createWorkspace"):(ar?"استعادة كلمة المرور":"Reset your password")}</h2>
      <p className="mb-6 mt-1 text-sm text-muted">{mode==="signin"?t("authSignInDescription"):mode==="signup"?t("authSignUpDescription"):(ar?"اكتب بريدك لإرسال رابط آمن لإعادة تعيين كلمة المرور.":"Enter your email and we’ll send a secure password reset link.")}</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("email")}><Input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></Field>
        {mode!=="forgot"&&<Field label={t("password")}><Input type="password" autoComplete={mode==="signin"?"current-password":"new-password"} minLength={mode==="signup"?12:6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••••••"/></Field>}
        {mode==="signup"&&<p className="text-xs leading-5 text-muted">{ar?"12 حرفًا على الأقل، حرف كبير وصغير، رقم ورمز خاص.":"At least 12 characters, uppercase and lowercase letters, a number and a symbol."}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy?t("loading"):mode==="signin"?t("signIn"):mode==="signup"?t("signUp"):(ar?"إرسال رابط الاستعادة":"Send reset link")}</Button>
      </form>
      {mode!=="forgot"&&<Button variant="secondary" className="mt-3 w-full" onClick={google}>{t("google")}</Button>}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-sm text-muted">
       {mode==="signin"?<><span>{t("noAccount")}</span><button className="font-semibold text-gold hover:underline" onClick={()=>setMode("signup")}>{t("signUp")}</button><button className="font-semibold text-gold hover:underline" onClick={()=>setMode("forgot")}>{ar?"نسيت كلمة المرور؟":"Forgot password?"}</button></>:<><span>{mode==="signup"?t("haveAccount"):(ar?"رجوع لتسجيل الدخول؟":"Remembered your password?")}</span><button className="font-semibold text-gold hover:underline" onClick={()=>setMode("signin")}>{t("signIn")}</button></>}
      </div>
      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">{t("privateDataNote")}</p>
    </Card>
  </div>;
}
