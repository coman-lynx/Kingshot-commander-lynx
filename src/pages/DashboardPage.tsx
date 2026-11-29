import { useQuery } from "@tanstack/react-query";
import { Activity, Database, Globe2, ShieldCheck, ArrowUpRight } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "react-router-dom";
import { Card, Badge, EmptyState, Button } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { supabase } from "../lib/supabase";
import type { ChangeLogEntry, AccountRecord } from "../lib/types";

export default function DashboardPage() {
  const { activeAccount, t, accounts } = useAppContext();
  const accountId = activeAccount?.id;
  const records = useQuery({
    queryKey:["dashboard-records",accountId],
    enabled:!!accountId,
    queryFn:async()=> {
      const {data,error}=await supabase.from("account_records").select("category").eq("account_id",accountId!);
      if(error)throw error;
      return (data??[]) as Pick<AccountRecord,"category">[];
    },
  });
  const changes = useQuery({
    queryKey:["dashboard-changes",accountId],
    enabled:!!accountId,
    queryFn:async()=> {
      const {data,error}=await supabase.from("account_change_log").select("id,account_id,category,description,old_data,new_data,created_at,action,source").eq("account_id",accountId!).order("created_at",{ascending:false}).limit(6);
      if(error)throw error;
      return (data??[]) as ChangeLogEntry[];
    },
  });
  if(!accounts.length) return <EmptyState title={t("noAccounts")} detail="Add your first Kingshot account to start tracking verified data."/>;
  const counts = Object.entries((records.data??[]).reduce<Record<string,number>>((acc,r)=>{acc[r.category]=(acc[r.category]??0)+1;return acc;},{})).map(([name,count])=>({name,count}));
  return <div className="space-y-5">
    <section className="hero-panel">
      <div><Badge>ACTIVE ACCOUNT</Badge><h2 className="mt-3 text-2xl font-bold">{activeAccount?.account_name}</h2><p className="mt-1 text-sm text-muted">{activeAccount?.player_name||"Governor not set"} · {t("kingdom")} {activeAccount?.kingdom??"—"}</p></div>
      <Link to="/accounts"><Button variant="secondary">{t("accounts")} <ArrowUpRight size={15}/></Button></Link>
    </section>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={Globe2} label={t("kingdom")} value={activeAccount?.kingdom??"—"} detail="Account profile"/>
      <Metric icon={Activity} label={t("totalPower")} value={activeAccount?.total_power?.toLocaleString()??"—"} detail="Saved account value"/>
      <Metric icon={Database} label={t("savedRecords")} value={records.data?.length??"—"} detail="Across all modules"/>
      <Metric icon={ShieldCheck} label={t("provider")} value={t("notConnected")} detail="Manual data entry only"/>
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]">
      <Card><div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold">Data coverage</h3><p className="text-xs text-muted">Saved records by module · actual database values</p></div><Badge>{records.data?.length??0} {t("records")}</Badge></div>
        {counts.length ? <div className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={counts} margin={{top:8,right:8,left:-18,bottom:45}}><CartesianGrid stroke="#29384d" vertical={false}/><XAxis dataKey="name" tick={{fill:"#929baa",fontSize:10}} angle={-25} textAnchor="end" interval={0}/><YAxis allowDecimals={false} tick={{fill:"#929baa",fontSize:10}}/><Tooltip contentStyle={{background:"#101827",border:"1px solid #29384d",borderRadius:12}}/><Bar dataKey="count" fill="#d6ae55" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>:<EmptyState title="No saved records yet" detail="Add hero records to begin building your dashboard."/>}
      </Card>
      <Card><div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold">{t("recentChanges")}</h3><p className="text-xs text-muted">Database-generated history</p></div><Link className="text-xs font-semibold text-gold" to="/change-log">View all</Link></div>
        {changes.isLoading?<p className="text-sm text-muted">{t("loading")}</p>:changes.data?.length?<div className="space-y-3">{changes.data.map(c=><div key={c.id} className="border-b border-line pb-3 last:border-0"><div className="flex items-start justify-between gap-3"><p className="text-sm">{c.description}</p><Badge>{c.action??"event"}</Badge></div><p className="mt-1 text-[11px] text-muted">{c.category??"—"} · {new Date(c.created_at).toLocaleString()}</p></div>)}</div>:<EmptyState title={t("noChanges")}/>}
      </Card>
    </div>
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-bold">{t("manualOnly")}</h3><p className="mt-1 max-w-2xl text-sm text-muted">{t("gameProviderWarning")}</p></div><Badge>PROVIDER NOT CONNECTED</Badge></Card>
  </div>;
}
function Metric({icon:Icon,label,value,detail}:{icon:typeof Globe2;label:string;value:React.ReactNode;detail:string}) {
  return <Card className="p-4"><div className="flex items-center justify-between"><span className="text-xs text-muted">{label}</span><Icon size={17} className="text-gold"/></div><div className="mt-2 text-2xl font-bold tabular-nums">{value}</div><div className="mt-1 text-[11px] text-muted">{detail}</div></Card>;
}