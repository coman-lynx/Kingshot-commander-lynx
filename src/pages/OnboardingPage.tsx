import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { accountSchema, optionalNumber } from "../lib/validation";
import { supabase } from "../lib/supabase";
import { useAppContext } from "../lib/app-context";
import { Button, Card, Field, Input } from "../components/ui";

export default function OnboardingPage() {
  const { t } = useAppContext();
  const [name,setName] = useState("");
  const [governor,setGovernor] = useState("");
  const [kingdom,setKingdom] = useState("");
  const [power,setPower] = useState("");
  const [playerId,setPlayerId] = useState("");
  const [busy,setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const k = optionalNumber(kingdom), p = optionalNumber(power);
    const parsed = accountSchema.safeParse({
      account_name:name, player_name:governor.trim() || null, kingdom:k, total_power:p,
      external_player_id:playerId.trim() || null, notes:"", primary:true,
    });
    if (!parsed.success || Number.isNaN(k) || Number.isNaN(p)) { toast.error(parsed.success ? "Enter valid numeric values." : parsed.error.issues[0]?.message ?? t("error")); return; }
    setBusy(true);
    try {
      const { error } = await supabase.from("player_accounts").insert({
        account_name:parsed.data.account_name, player_name:parsed.data.player_name,
        kingdom:parsed.data.kingdom, total_power:parsed.data.total_power,
        external_player_id:parsed.data.external_player_id, metadata:{ primary:true },
      });
      if (error) throw error;
      await qc.invalidateQueries({queryKey:["accounts"]});
      toast.success("Your first account is ready.");
      navigate("/");
    } catch (err) { toast.error(err instanceof Error ? err.message : t("error")); }
    finally { setBusy(false); }
  };
  return <div className="mx-auto grid min-h-[72vh] max-w-2xl place-items-center">
    <Card className="w-full p-6 sm:p-8">
      <div className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-gold">FIRST-TIME SETUP</div>
      <h2 className="text-2xl font-bold">{t("onboarding")}</h2>
      <p className="mb-6 mt-2 text-sm text-muted">Only enter values you know. Leave unknown fields empty.</p>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label={t("accountName")}><Input required value={name} onChange={e=>setName(e.target.value)} maxLength={80}/></Field>
        <Field label={t("governorName")}><Input value={governor} onChange={e=>setGovernor(e.target.value)}/></Field>
        <Field label={t("kingdom")}><Input inputMode="numeric" value={kingdom} onChange={e=>setKingdom(e.target.value)} placeholder="—"/></Field>
        <Field label={t("totalPower")}><Input inputMode="numeric" value={power} onChange={e=>setPower(e.target.value)} placeholder="—"/></Field>
        <div className="sm:col-span-2"><Field label={t("playerId")}><Input value={playerId} onChange={e=>setPlayerId(e.target.value)}/></Field></div>
        <div className="mt-2 flex justify-end sm:col-span-2"><Button type="submit" variant="primary" disabled={busy}>{busy?t("loading"):t("continue")}</Button></div>
      </form>
    </Card>
  </div>;
}