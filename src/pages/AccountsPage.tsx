import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Star, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { accountSchema, optionalNumber } from "../lib/validation";
import { supabase } from "../lib/supabase";
import { useAppContext } from "../lib/app-context";
import type { PlayerAccount } from "../lib/types";
import { Button, Card, Dialog, EmptyState, Field, Input } from "../components/ui";

type Draft = { account_name:string; player_name:string; kingdom:string; total_power:string; external_player_id:string; notes:string; primary:boolean };
const emptyDraft:Draft={account_name:"",player_name:"",kingdom:"",total_power:"",external_player_id:"",notes:"",primary:false};

export default function AccountsPage() {
  const { accounts, activeAccount, setActiveAccountId, t } = useAppContext();
  const qc=useQueryClient();
  const [open,setOpen]=useState(false);
  const [editing,setEditing]=useState<PlayerAccount|null>(null);
  const [draft,setDraft]=useState<Draft>(emptyDraft);
  const [busy,setBusy]=useState(false);
  const start=(a?:PlayerAccount)=>{setEditing(a??null);setDraft(a?{
    account_name:a.account_name,player_name:a.player_name??"",kingdom:a.kingdom?.toString()??"",
    total_power:a.total_power?.toString()??"",external_player_id:a.external_player_id??"",
    notes:String(a.metadata?.notes??""),primary:Boolean(a.metadata?.primary),
  }:emptyDraft);setOpen(true)};
  const update=(k:keyof Draft,v:string|boolean)=>setDraft(p=>({...p,[k]:v}));
  const save=async(e:React.FormEvent)=> {
    e.preventDefault();
    const kingdom=optionalNumber(draft.kingdom),power=optionalNumber(draft.total_power);
    const parsed=accountSchema.safeParse({account_name:draft.account_name,player_name:draft.player_name.trim()||null,kingdom,total_power:power,external_player_id:draft.external_player_id.trim()||null,notes:draft.notes,primary:draft.primary});
    if(!parsed.success||Number.isNaN(kingdom)||Number.isNaN(power)){toast.error(parsed.success?"Enter valid whole numbers.":parsed.error.issues[0]?.message??t("error"));return;}
    setBusy(true);
    try {
      if(parsed.data.primary) for(const a of accounts.filter(x=>x.id!==editing?.id&&x.metadata?.primary)) {
        const {error}=await supabase.from("player_accounts").update({metadata:{...a.metadata,primary:false}}).eq("id",a.id);
        if(error)throw error;
      }
      const payload={account_name:parsed.data.account_name,player_name:parsed.data.player_name,kingdom:parsed.data.kingdom,total_power:parsed.data.total_power,external_player_id:parsed.data.external_player_id,metadata:{...(editing?.metadata??{}),notes:parsed.data.notes,primary:parsed.data.primary}};
      const result=editing?await supabase.from("player_accounts").update(payload).eq("id",editing.id):await supabase.from("player_accounts").insert(payload);
      if(result.error)throw result.error;
      await qc.invalidateQueries({queryKey:["accounts"]});
      toast.success("Account saved.");setOpen(false);
    } catch(err){toast.error(err instanceof Error?err.message:t("error"));}
    finally{setBusy(false);}
  };
  const remove=async(a:PlayerAccount)=>{
    if(!window.confirm(t("confirmDelete")))return;
    const {error}=await supabase.from("player_accounts").delete().eq("id",a.id);
    if(error){toast.error(error.message);return;}
    await qc.invalidateQueries({queryKey:["accounts"]});
    toast.success("Account deleted.");
  };
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t("accounts")}</h2><p className="mt-1 text-sm text-muted">Accounts are private to your signed-in user.</p></div><Button variant="primary" onClick={()=>start()}><Plus size={16}/>{t("addAccount")}</Button></div>
    {accounts.length? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{accounts.map(a=><Card key={a.id} className={activeAccount?.id===a.id?"border-gold/50":""}>
      <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-panel2 text-gold"><UserRound size={18}/></div><div className="min-w-0"><h3 className="truncate font-bold">{a.account_name}</h3><p className="truncate text-xs text-muted">{a.player_name||"Governor not set"}</p></div></div>{a.metadata?.primary&&<span className="text-gold"><Star size={17} fill="currentColor"/></span>}</div>
      <div className="mt-4 grid grid-cols-2 gap-3"><div><p className="text-[11px] text-muted">{t("kingdom")}</p><p className="font-semibold">{a.kingdom??"—"}</p></div><div><p className="text-[11px] text-muted">{t("totalPower")}</p><p className="font-semibold tabular-nums">{a.total_power?.toLocaleString()??"—"}</p></div></div>
      <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant={activeAccount?.id===a.id?"primary":"secondary"} onClick={()=>setActiveAccountId(a.id)}>{activeAccount?.id===a.id?"Active":"Select"}</Button><Button size="sm" variant="secondary" onClick={()=>start(a)}><Pencil size={14}/>{t("edit")}</Button><Button size="sm" variant="danger" onClick={()=>remove(a)}><Trash2 size={14}/></Button></div>
    </Card>)}</div>:<EmptyState title={t("noAccounts")} detail="Create a game account to begin."/ >}
    <Dialog open={open} onOpenChange={setOpen} title={editing?t("edit"):t("addAccount")}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label={t("accountName")}><Input required maxLength={80} value={draft.account_name} onChange={e=>update("account_name",e.target.value)}/></Field>
        <Field label={t("governorName")}><Input value={draft.player_name} onChange={e=>update("player_name",e.target.value)}/></Field>
        <Field label={t("kingdom")}><Input inputMode="numeric" value={draft.kingdom} onChange={e=>update("kingdom",e.target.value)} placeholder="—"/></Field>
        <Field label={t("totalPower")}><Input inputMode="numeric" value={draft.total_power} onChange={e=>update("total_power",e.target.value)} placeholder="—"/></Field>
        <div className="sm:col-span-2"><Field label={t("playerId")}><Input value={draft.external_player_id} onChange={e=>update("external_player_id",e.target.value)}/></Field></div>
        <div className="sm:col-span-2"><Field label={t("notes")}><textarea className="min-h-24 w-full rounded-xl border border-line bg-[#0b1422] p-3 text-sm outline-none focus:border-gold/70" value={draft.notes} onChange={e=>update("notes",e.target.value)}/></Field></div>
        <label className="flex items-center gap-2 text-sm text-muted sm:col-span-2"><input type="checkbox" checked={draft.primary} onChange={e=>update("primary",e.target.checked)}/>{t("primary")}</label>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" onClick={()=>setOpen(false)}>{t("cancel")}</Button><Button type="submit" variant="primary" disabled={busy}>{busy?t("loading"):t("save")}</Button></div>
      </form>
    </Dialog>
  </div>;
}