import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAppContext } from "../lib/app-context";
import { Button, Card, Field, Input } from "../components/ui";

const passwordPolicy=(value:string)=>value.length>=12&&/[a-z]/.test(value)&&/[A-Z]/.test(value)&&/[0-9]/.test(value)&&value.split("").some(ch=>!/[A-Za-z0-9]/.test(ch)&&ch.trim()!=="");

export function ResetPasswordPage() {
  const { language } = useAppContext();
  const ar=language==="ar";
  const navigate=useNavigate();
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const submit=async(e:FormEvent)=>{
    e.preventDefault();
    if(!passwordPolicy(password)){toast.error(ar?"كلمة المرور يجب أن تكون 12 حرفًا على الأقل وتحتوي على حرف كبير وصغير ورقم ورمز.":"Use at least 12 characters with uppercase, lowercase, a number and a symbol.");return;}
    if(password!==confirm){toast.error(ar?"كلمتا المرور غير متطابقتين.":"Passwords do not match.");return;}
    setBusy(true);
    try{
      const {data:{session},error:sessionError}=await supabase.auth.getSession();
      if(sessionError)throw sessionError;
      if(!session)throw new Error(ar?"رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.":"This recovery link is invalid or expired. Request a new one.");
      const {error}=await supabase.auth.updateUser({password});
      if(error)throw error;
      toast.success(ar?"تم تغيير كلمة المرور بنجاح.":"Password updated successfully.");
      await navigate({to:"/"});
    }catch(error){toast.error(error instanceof Error?error.message:(ar?"تعذر تحديث كلمة المرور.":"Could not update password."));}
    finally{setBusy(false);}
  };
  return <div className="grid min-h-[78vh] place-items-center">
    <Card className="w-full max-w-[430px] p-6 sm:p-8">
      <div className="mb-5 flex items-center gap-2 text-gold"><ShieldCheck size={18}/><span className="text-xs font-semibold">{ar?"استعادة آمنة للحساب":"Secure account recovery"}</span></div>
      <h2 className="text-2xl font-bold">{ar?"تعيين كلمة مرور جديدة":"Set a new password"}</h2>
      <p className="mb-6 mt-2 text-sm leading-6 text-muted">{ar?"اكتب كلمة مرور جديدة لتفعيل دخولك مرة أخرى.":"Choose a new password to restore access to your account."}</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label={ar?"كلمة المرور الجديدة":"New password"}><Input type="password" autoComplete="new-password" required minLength={12} value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••••••"/></Field>
        <Field label={ar?"تأكيد كلمة المرور":"Confirm new password"}><Input type="password" autoComplete="new-password" required minLength={12} value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="••••••••••••"/></Field>
        <p className="text-xs leading-5 text-muted">{ar?"12 حرفًا على الأقل، حرف كبير وصغير، رقم ورمز خاص.":"At least 12 characters, uppercase and lowercase letters, a number and a symbol."}</p>
        <Button type="submit" variant="primary" className="w-full" disabled={busy||!password||!confirm}>{busy?(ar?"جارٍ الحفظ…":"Saving…"):(ar?"حفظ كلمة المرور الجديدة":"Save new password")}</Button>
      </form>
    </Card>
  </div>;
}
