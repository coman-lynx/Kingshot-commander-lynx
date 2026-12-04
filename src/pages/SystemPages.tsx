import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Camera, RefreshCw, Settings2, AlertCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, EmptyState, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { supabase } from "../lib/supabase";
import type { ChangeLogEntry, Snapshot, SyncRun } from "../lib/types";
import type { Language, TranslationKey } from "../lib/i18n";
import { assertPasswordSafe, isStrongPassword, passwordSafetyMessage } from "../lib/password-security.js";
import { signOutUser } from "../lib/auth-flow.js";

export function PlaceholderPage({titleKey}:{titleKey:TranslationKey}) {
 const {t}=useAppContext();
 const title=t(titleKey);
 return <Card className="mx-auto max-w-3xl py-12 text-center">
  <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-panel2 text-gold"><AlertCircle size={24}/></div>
  <Badge>{t("coming")}</Badge><h2 className="mt-4 text-xl font-bold">{title}</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">{t("comingText")}</p>
  <p className="mt-5 text-xs text-muted">{t("phaseOne")} · {t("noGameSync")}</p>
 </Card>;
}

export function SnapshotsPage() {
 const {activeAccount,t}=useAppContext();
 const qc=useQueryClient();
 const q=useQuery({
  queryKey:["snapshots",activeAccount?.id],enabled:!!activeAccount,
  queryFn:async()=>{const {data,error}=await supabase.from("account_snapshots").select("*").eq("account_id",activeAccount!.id).order("snapshot_date",{ascending:false});if(error)throw error;return (data??[]) as Snapshot[];},
 });
 const create=useMutation({
  mutationFn:async()=>{
   const {data:records,error}=await supabase.from("account_records").select("category,record_name,data").eq("account_id",activeAccount!.id);
   if(error)throw error;
   const a=activeAccount!;
   const payload={account_id:a.id,snapshot_date:new Date().toISOString().slice(0,10),source:"manual",completeness:"partial",data:{account:{account_name:a.account_name,player_name:a.player_name,kingdom:a.kingdom,total_power:a.total_power,metadata:a.metadata},records:records??[]}};
   const result=await supabase.from("account_snapshots").insert(payload);
   if(result.error)throw result.error;
  },
  onSuccess:async()=>{await qc.invalidateQueries({queryKey:["snapshots",activeAccount?.id]});toast.success(t("snapshotCreated"));},
  onError:e=>toast.error(e.message),
 });
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t("snapshots")}</h2><p className="mt-1 text-sm text-muted">{t("snapshotDescription")}</p></div><Button variant="primary" onClick={()=>create.mutate()} disabled={create.isPending}><Camera size={16}/>{create.isPending?t("loading"):t("createSnapshot")}</Button></div>
  {q.isLoading?<p className="text-sm text-muted">{t("loading")}</p>:q.data?.length?<div className="space-y-3">{q.data.map(s=><Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{s.snapshot_date}</p><p className="mt-1 text-xs text-muted">{new Date(s.captured_at).toLocaleString()} · {s.source}</p></div><div className="flex items-center gap-2"><Badge>{s.completeness}</Badge><span className="text-xs text-muted">{Array.isArray(s.data.records)?s.data.records.length:0} records</span></div></Card>)}</div>:<EmptyState title={t("noSnapshots")} detail={t("snapshotEmptyDetail")}/>}
 </div>;
}

export function ChangeLogPage() {
 const {activeAccount,t}=useAppContext();
 const [action,setAction]=useState("all");
 const [category,setCategory]=useState("all");
 const [search,setSearch]=useState("");
 const q=useQuery({
  queryKey:["change-log",activeAccount?.id],enabled:!!activeAccount,
  queryFn:async()=>{const {data,error}=await supabase.from("account_change_log").select("id,account_id,category,description,old_data,new_data,created_at,action,source").eq("account_id",activeAccount!.id).order("created_at",{ascending:false}).limit(300);if(error)throw error;return (data??[]) as ChangeLogEntry[];},
 });
 const categories=useMemo(()=>Array.from(new Set((q.data??[]).map(x=>x.category).filter(Boolean))) as string[],[q.data]);
 const rows=(q.data??[]).filter(x=>(action==="all"||x.action===action)&&(category==="all"||x.category===category)&&(x.description+" "+(x.category??"")+" "+(x.source??"")).toLowerCase().includes(search.toLowerCase()));
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4"><div><h2 className="text-xl font-bold">{t("changeLog")}</h2><p className="mt-1 text-sm text-muted">{t("readOnly")} · {t("changeLogDescription")}</p></div>
  <Card className="grid gap-3 sm:grid-cols-3"><Field label={t("search")}><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("search")}/></Field><Field label={t("action")}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={action} onChange={e=>setAction(e.target.value)}><option value="all">{t("all")}</option>{["create","update","delete","snapshot","sync","settings"].map(x=><option key={x}>{x}</option>)}</select></Field><Field label={t("category")}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{t("all")}</option>{categories.map(x=><option key={x}>{x}</option>)}</select></Field></Card>
  {q.isLoading?<p className="text-sm text-muted">{t("loading")}</p>:rows.length?<div className="space-y-2">{rows.map(x=><Card key={x.id} className="p-4"><div className="flex flex-wrap items-start justify-between gap-2"><p className="text-sm font-medium">{x.description}</p><Badge>{x.action??"event"}</Badge></div><p className="mt-2 text-xs text-muted">{x.category??"—"} · {x.source} · {new Date(x.created_at).toLocaleString()}</p></Card>)}</div>:<EmptyState title={t("noResults")}/>}
 </div>;
}

export function SyncPage() {
 const {activeAccount,t,language,user}=useAppContext();
 const qc=useQueryClient();
 const q=useQuery({
  queryKey:["sync-runs",activeAccount?.id],enabled:!!activeAccount,
  queryFn:async()=>{const {data,error}=await supabase.from("account_sync_runs").select("*").eq("account_id",activeAccount!.id).order("started_at",{ascending:false}).limit(1);if(error)throw error;return (data??[]) as SyncRun[];},
  refetchInterval:30_000,
 });
 const importedProfile=useQuery({
  queryKey:["game-sync-profile",activeAccount?.id],
  enabled:!!activeAccount,
  queryFn:async()=>{
   const {data,error}=await supabase.from("account_records").select("data,updated_at").eq("account_id",activeAccount!.id).eq("category","game_sync").eq("record_name","MightPulse Profile").maybeSingle();
   if(error)throw error;
   return data as {data:Record<string,any>;updated_at:string}|null;
  },
  refetchInterval:30_000,
 });
 const progressionStatus=useQuery({
  queryKey:["progression-sync-status",activeAccount?.id],
  enabled:!!activeAccount,
  queryFn:async()=>{
   const {data,error}=await supabase.from("account_records").select("record_name,data,updated_at")
    .eq("account_id",activeAccount!.id).eq("category","game_sync")
    .in("record_name",["MightPulse Progression Boards","MightPulse Pet Details"]);
   if(error)throw error;
   return Object.fromEntries((data??[]).map((row:any)=>[row.record_name,row.data??{}]));
  },
  refetchInterval:30_000,
 });
 const gameSync=useMutation({
  mutationFn:async()=>{
   if(!activeAccount)throw new Error("No active account selected.");
   const {data,error}=await supabase.functions.invoke("sync-game-account",{body:{account_id:activeAccount.id}});
   if(error){
    let message=error.message;
    let code="";
    const context=(error as {context?:Response}).context;
    if(context instanceof Response){
     try{const detail=await context.clone().json() as {message?:string;error?:string};message=detail.message??detail.error??message;code=detail.error??"";}catch{/* keep SDK message */}
    }
    if(language==="ar"){
     if(code.includes("key_invalid")||code.includes("key_format")) message="مفتاح الربط المحفوظ غير صحيح. استخدم المفتاح الأصلي الذي يبدأ بـ kss_ من غير علامات اقتباس أو نص إضافي.";
     else if(code==="provider_http_401"||code==="invalid_api_key") message="الخدمة رفضت مفتاح الربط. تأكد أنه صحيح وغير ملغي.";
     else if(code==="provider_http_404") message="معرّف اللاعب غير موجود لدى الخدمة.";
     else if(code==="provider_http_429") message="تم تجاوز حد الطلبات. جرّب مرة أخرى بعد قليل.";
     else if(code==="provider_pending") message="ما زال البحث عن الحساب جاريًا. جرّب مرة أخرى بعد قليل.";
     else if(code==="sync_failed") message="حدث خطأ أثناء حفظ بيانات الحساب. حاول مرة أخرى.";
    }
    throw new Error(message);
   }
   if(!data?.ok)throw new Error(data?.message??data?.error??"Game sync failed.");
   return data as {status:"success"|"partial";heroes_received:number;records_received:number;sections?:{base:boolean;heroes:boolean;ranks:boolean;governor_gear:boolean};arena_sync?:{applied:boolean;skipped_stale:boolean;heroes_added:number;heroes_updated:number;heroes_unmatched:number;gear_pieces_updated:number;mastery_pieces_updated?:number};governor_gear_sync?:{applied:boolean;gear_pieces_updated:number;charms_updated:number;charms_legacy_keys_removed?:number;charms_unmapped:number;skipped_stale?:boolean;hidden?:boolean}};
  },
  onSuccess:async(data)=>{
   await Promise.all([
    qc.invalidateQueries({queryKey:["accounts",user?.id]}),
    qc.invalidateQueries({predicate:query=>!!activeAccount&&query.queryKey.includes(activeAccount.id)}),
    q.refetch({throwOnError:true}),
   ]);
   const arena=data.arena_sync;
   const arenaMessage=arena?.skipped_stale
    ?(language==="ar"?" بيانات الأبطال قديمة مؤقتًا؛ لم يتم استبدال بيانات أبطالك. أعد المزامنة بعد تحديث المصدر.":" Arena data is cached and stale; saved heroes were left untouched. Sync again when the source refreshes.")
    :arena?.applied
     ?(language==="ar"?` تمت إضافة ${arena.heroes_added} بطل جديد وتحديث ${arena.heroes_updated} بطل و${arena.gear_pieces_updated} قطعة عتاد، منها ${arena.mastery_pieces_updated??0} مستوى Mastery، في أبطالي.`:` Added ${arena.heroes_added} new heroes, updated ${arena.heroes_updated} heroes and ${arena.gear_pieces_updated} gear pieces, including ${arena.mastery_pieces_updated??0} mastery values, in My Heroes.`)
     :arena&&arena.heroes_unmatched>0
      ?(language==="ar"?` لم يتم العثور على سجل في أبطالي لـ ${arena.heroes_unmatched} من أبطال الساحة؛ لم تتم إضافتهم تلقائيًا.`:` ${arena.heroes_unmatched} Arena heroes have no matching My Heroes record, so they were not added automatically.`)
      :"";
   const governor=data.governor_gear_sync;
   const governorMessage=governor?.skipped_stale
    ?(language==="ar"?" بيانات عتاد الحاكم والتمائم مؤجلة لأن نسخة المصدر قديمة.":" Governor Gear and Charms were skipped because the provider snapshot is stale.")
    :governor?.hidden
     ?(language==="ar"?" تفاصيل عتاد الحاكم مخفية من إعدادات اللعبة.":" Governor Gear is hidden by the game's privacy settings.")
     :governor?.applied
      ?(language==="ar"?` تم تحديث ${governor.gear_pieces_updated} قطعة عتاد حاكم و${governor.charms_updated} جوهرة تميمة.`:` Updated ${governor.gear_pieces_updated} Governor Gear pieces and ${governor.charms_updated} charms.`)
      :"";
   const syncMessage=language==="ar"
    ? (arena?.skipped_stale
      ? `تم استلام نسخة قديمة من المصدر (الأبطال: ${data.heroes_received})، لكن لم يتم تحديث أبطالك أو عتادهم. أعد المحاولة بعد تحديث بيانات MightPulse.${governorMessage}`
      : `تم تحديث بيانات الحساب. الأبطال المستوردون: ${data.heroes_received}.${arenaMessage}${governorMessage}`)
    : (arena?.skipped_stale
      ? `Received a cached snapshot (${data.heroes_received} heroes), but My Heroes and gear were NOT updated. Retry after MightPulse refreshes the data.${governorMessage}`
      : `Account data updated. Imported heroes: ${data.heroes_received}.${arenaMessage}${governorMessage}`);
   if(arena?.skipped_stale) toast.warning(syncMessage);
   else toast.success(syncMessage);
  },
  onError:async error=>{
   await q.refetch();
   toast.error(error instanceof Error?error.message:"Game sync failed.");
  },
 });
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 const latest=q.data?.[0];
 const syncedProfile=importedProfile.data?.data;
 const providerAgeSeconds=syncedProfile?.age_seconds!=null
  ?Number(syncedProfile.age_seconds)+(syncedProfile.synced_at?Math.max(0,(Date.now()-new Date(syncedProfile.synced_at).getTime())/1000):0)
  :null;
 const cooldownRemainingSeconds=syncedProfile?.fresh===false&&syncedProfile?.refresh==="cooldown"&&providerAgeSeconds!==null
  ?Math.max(0,7200-providerAgeSeconds):0;
 const cooldownActive=cooldownRemainingSeconds>0;
 const cooldownMinutes=Math.ceil(cooldownRemainingSeconds/60);
 const state=gameSync.isPending
  ?(language==="ar"?"جاري المزامنة…":"Syncing…")
  :latest?.status==="success"
   ?(language==="ar"?"تمت المزامنة بنجاح":"Synced successfully")
   :latest?.status==="partial"
    ?(language==="ar"?"تم تحديث بعض البيانات":"Partially updated")
    :latest?.status==="failed"
     ?(language==="ar"?"آخر محاولة لم تكتمل":"Last attempt failed")
     :(language==="ar"?"لم تتم المزامنة بعد":"Not synced yet");
 const errorMessage=gameSync.error instanceof Error?gameSync.error.message:null;
 return <div className="mx-auto w-full max-w-2xl space-y-4">
  <Card className="space-y-5 p-4 sm:p-6">
   <div className="flex min-w-0 items-center justify-between gap-3">
    <div className="min-w-0">
     <h2 className="text-xl font-bold">{language==="ar"?"مزامنة الحساب":"Account Sync"}</h2>
     <p className="mt-1 truncate text-sm text-muted">{activeAccount.account_name} · {language==="ar"?"المملكة":"Kingdom"} {activeAccount.kingdom??"—"}</p>
     <p className="mt-1 text-xs text-emerald-300">{language==="ar"?"المزامنة تلقائية لكل حساب مرتبط داخل مساحة كل مستخدم عند فتح الموقع، وتتكرر كل ساعتين أثناء بقائه مفتوحًا.":"Automatic sync runs for every linked account in each user's workspace when the site opens, then every two hours while it stays open."}</p>
    </div>
    <Badge className={latest?.status==="success"?"border-emerald-500/30 bg-emerald-500/10 text-emerald-300":latest?.status==="failed"?"border-red-500/30 bg-red-500/10 text-red-300":latest?.status==="partial"?"border-amber-500/30 bg-amber-500/10 text-amber-200":""}>{state}</Badge>
   </div>
   <Button className="h-14 w-full justify-center gap-3 whitespace-normal px-4 text-base font-semibold" variant="primary" disabled={gameSync.isPending||!activeAccount.external_player_id||cooldownActive} onClick={()=>gameSync.mutate()}>
    <RefreshCw size={19} className={gameSync.isPending?"shrink-0 animate-spin":"shrink-0"}/>
    <span>{gameSync.isPending?(language==="ar"?"جاري مزامنة بيانات اللعبة…":"Syncing game data…"):(language==="ar"?"مزامنة بيانات اللعبة":"Sync Game Data")}</span>
   </Button>
   {cooldownActive&&<div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-6 text-amber-200">
    <b>{language==="ar"?"المصدر في فترة تهدئة مؤقتة":"Provider refresh cooldown"}</b>
    <p className="mt-1">{language==="ar"?`MightPulse حدّث بيانات الأبطال وعتاد الحاكم مؤخرًا، ولا يسمح بتحديث الملف الكامل أكثر من مرة كل ساعتين. المزامنة الأخيرة استلمت نسخة مخزنة؛ لذلك لم نغيّر بيانات أبطالك. يمكنك المحاولة بعد حوالي ${cooldownMinutes} دقيقة.`:`MightPulse recently refreshed the full profile and allows a full refresh only once every two hours. The last sync received a cached snapshot, so your saved heroes and gear were left untouched. You can retry in about ${cooldownMinutes} minutes.`}</p>
   </div>}
   {!activeAccount.external_player_id&&<p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-6 text-amber-200">{language==="ar"?"أضف رقم Governor ID للحساب أولًا.":"Add the account Governor ID first."}</p>}
   {errorMessage&&<div role="alert" className="break-words rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-sm leading-6 text-red-200">{errorMessage}</div>}
   <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-sm">
    <span className="text-muted">{language==="ar"?"آخر تحديث":"Last update"}</span>
    <span className="text-right">{latest?.finished_at?new Date(latest.finished_at).toLocaleString(language==="ar"?"ar-EG":"en-US"):(language==="ar"?"لا يوجد":"—")}</span>
   </div>
   <p className="text-xs leading-5 text-muted">{language==="ar"?"تُضاف أبطال فريق دفاع الساحة تلقائيًا إلى أبطالي إذا لم يكونوا موجودين، وتُحدّث سجلاتهم وعتادهم عند كل مزامنة حديثة. القيم غير المتاحة لا تُستبدل، وأهداف التطوير اليدوية تظل محفوظة.":"Arena defense-team heroes are automatically added to My Heroes when missing, then their hero and gear records are refreshed on each fresh sync. Missing source values are not overwritten, and manual upgrade targets are preserved."}</p>
  </Card>
  {progressionStatus.data&&(()=>{
   const boardData=progressionStatus.data["MightPulse Progression Boards"]??{};
   const boardMap=boardData.boards??{};
   const petDetails=progressionStatus.data["MightPulse Pet Details"]??{};
   const items=[
    {key:"master_power",title:language==="ar"?"قوة الـMasters":"Master Power",detail:language==="ar"?"ترتيب القوة فقط؛ مستويات كل Master وأبحاثه غير متاحة من المصدر.":"Power ranking only; individual Master levels and research are not exposed by the provider."},
    {key:"pet_power",title:language==="ar"?"قوة الحيوانات":"Pet Power",detail:language==="ar"?"ترتيب القوة فقط؛ مستويات كل Pet ومهاراته غير متاحة من المصدر.":"Power ranking only; individual pet levels and skills are not exposed by the provider."},
    {key:"building_power",title:language==="ar"?"قوة المباني":"Building Power",detail:language==="ar"?"ترتيب إجمالي فقط؛ مستويات المباني منفردة غير متاحة.":"Aggregate ranking only; individual building levels are not exposed."},
    {key:"research_power",title:language==="ar"?"قوة الأبحاث":"Research Power",detail:language==="ar"?"ترتيب إجمالي فقط؛ مستويات التقنيات وقائمة الأبحاث غير متاحة.":"Aggregate ranking only; individual technology levels and research queue are not exposed."},
    {key:"troop_power",title:language==="ar"?"قوة القوات":"Troop Power",detail:language==="ar"?"ترتيب إجمالي فقط؛ أعداد القوات حسب الفئة والمستوى غير متاحة.":"Aggregate ranking only; troop counts by type and tier are not exposed."},
   ];
   const statusLabel=(status:string)=>{
    if(status==="ranked")return language==="ar"?"ضمن أول 100":"Top 100";
    if(status==="not_in_top_100")return language==="ar"?"خارج أول 100":"Outside top 100";
    if(status==="board_unavailable"||status==="unavailable")return language==="ar"?"غير متاح":"Unavailable";
    if(status==="provider_error")return language==="ar"?"خطأ من المصدر":"Provider error";
    if(status==="provider_payload_received")return language==="ar"?"وصلت بيانات":"Payload received";
    return language==="ar"?"تفاصيل غير مدعومة":"Details unsupported";
   };
   const petDetailSupported=petDetails.status==="synced"||petDetails.status==="provider_payload_received"||petDetails.status==="updated";
   return <Card className="space-y-4 p-4 sm:p-5">
    <div><h3 className="font-bold">{language==="ar"?"مزامنة التقدم التفصيلي":"Progression Sync Coverage"}</h3><p className="mt-1 text-xs leading-5 text-muted">{language==="ar"?"المصدر يوفّر لوحات ترتيب إجمالي لبعض الأنظمة، لكنه لا يوفّر حاليًا بيانات كل عنصر ومستواه.":"The provider exposes aggregate kingdom power boards for some systems, but not each item's individual level."}</p></div>
    <div className="space-y-2">
     {items.map(item=>{
      const value=boardMap[item.key]??{};
      const status=String(value.status??"unavailable");
      return <div key={item.key} className="rounded-xl bg-panel2 p-3">
       <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{item.title}</b><Badge>{statusLabel(status)}</Badge></div>
       {status==="ranked"&&<p className="mt-1 text-xs font-semibold tabular-nums">{language==="ar"?"الترتيب: ":"Rank: "}#{value.rank??"—"} · {language==="ar"?"القوة: ":"Power: "}{value.score==null?"—":Number(value.score).toLocaleString()}</p>}
       <p className="mt-1 text-xs leading-5 text-muted">{item.detail}</p>
      </div>;
     })}
    </div>
    <div className="rounded-xl border border-line p-3">
     <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{language==="ar"?"بيانات كل Pet":"Individual Pet Details"}</b><Badge>{petDetailSupported?statusLabel("provider_payload_received"):statusLabel("unsupported_by_provider")}</Badge></div>
     <p className="mt-1 text-xs leading-5 text-muted">{language==="ar"?"حالة المزامنة: ":"Sync status: "}{statusLabel(String(petDetails.status??"unsupported_by_provider"))} · {language==="ar"?"المصدر لم يرسل مستويات الحيوانات الفردية حتى الآن.":"The provider has not supplied individual pet levels so far."}</p>
    </div>
    <p className="text-[10px] text-muted">{language==="ar"?"آخر تحديث للوحات: ":"Boards updated: "}{boardData.synced_at?new Date(boardData.synced_at).toLocaleString(language):"—"}</p>
   </Card>;
  })()}
  {importedProfile.data?.data&&(()=>{
   const profile=importedProfile.data.data;
   const player=profile.player??{};
   const ranks=profile.ranks??{};
   const alliance=player.alliance??{};
   const stats=[
    [language==="ar"?"القوة":"Power",player.power],
    [language==="ar"?"القتلى":"Kills",player.kills],
    ["VIP",player.vip],
    [language==="ar"?"مستوى المدينة":"Town Center",player.town_center_level??ranks.town_center_level],
    [language==="ar"?"ترتيب القوة":"Power rank",ranks.power_rank!=null?"#"+ranks.power_rank:null],
    [language==="ar"?"ترتيب القتلى":"Kills rank",ranks.kills_rank!=null?"#"+ranks.kills_rank:null],
    [language==="ar"?"ترتيب الاختبارات":"Mystic rank",ranks.mystic_rank!=null?"#"+ranks.mystic_rank:null],
    [language==="ar"?"ترتيب الهجرة":"Migrant rank",ranks.migrant_rank!=null?"#"+ranks.migrant_rank:null],
   ].filter(item=>item[1]!==null&&item[1]!==undefined);
   const boards=Array.isArray(ranks.leaderboards)?ranks.leaderboards:[];
   const governorGear=profile.gov_gear??null;
   const governorGearItems=Array.isArray(governorGear?.items)?governorGear.items:[];
   const governorCharms=Array.isArray(profile.gov_charms)?profile.gov_charms:governorGearItems.flatMap((item:any)=>Array.isArray(item.gems)?item.gems.map((gem:any)=>({...gem,governor_gear_name:item.name??item.slot??null})):[]);
   return <Card className="space-y-4 p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">{language==="ar"?"البيانات المستوردة":"Imported account data"}</h3><p className="mt-1 text-xs text-muted">{language==="ar"?"ملخص القراءة من اللعبة":"Read-only game profile summary"}</p></div><Badge>{profile.fresh?(language==="ar"?"حديثة":"Fresh"):(language==="ar"?"من الذاكرة المؤقتة":"Cached")}</Badge></div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{stats.map(([label,value])=><div key={String(label)} className="rounded-xl bg-panel2 p-3"><p className="text-[10px] text-muted">{label}</p><p className="mt-1 break-words text-sm font-bold tabular-nums">{typeof value==="number"?value.toLocaleString():String(value)}</p></div>)}</div>
    {alliance.name&&<div className="rounded-xl border border-line p-3 text-sm"><span className="text-muted">{language==="ar"?"التحالف: ":"Alliance: "}</span><strong>{alliance.name}</strong>{alliance.abbr?" ("+alliance.abbr+")":""}{alliance.rank_label?" · "+alliance.rank_label:""}</div>}
    {boards.length>0&&<div><p className="mb-2 text-xs font-semibold text-muted">{language==="ar"?"تصنيفات المملكة":"Kingdom leaderboards"}</p><div className="grid gap-2 sm:grid-cols-2">{boards.map((item:any,index:number)=><div key={item.rank_type??index} className="flex items-center justify-between gap-2 rounded-lg bg-panel2/70 px-3 py-2 text-xs"><span>{item.name}</span><strong className="shrink-0">{item.kingdom_rank_label??(item.kingdom_rank!=null?"#"+item.kingdom_rank:"—")}</strong></div>)}</div></div>}
    <div className="space-y-3 border-t border-line pt-4">
     <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-bold">{language==="ar"?"عتاد الحاكم والتمائم":"Governor Gear & Charms"}</h4><p className="mt-1 text-xs text-muted">{language==="ar"?"قراءة مباشرة من قسم gov_gear في MightPulse.":"Read from MightPulse’s gov_gear section."}</p></div><Badge>{governorGear?.hidden?(language==="ar"?"مخفي":"Hidden"):governorGearItems.length+" "+(language==="ar"?"قطع":"items")}</Badge></div>
     {governorGear?.hidden?<p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-5 text-amber-200">{governorGear.message??(language==="ar"?"تفاصيل عتاد الحاكم مخفية بسبب إعدادات الخصوصية داخل اللعبة.":"Governor Gear details are hidden by the in-game privacy settings.")} {language==="ar"?"فعّل إظهار العتاد في إعدادات الخصوصية داخل اللعبة ثم أعد المزامنة.":"Enable equipment visibility in the game’s privacy settings, then sync again."}</p>:!governorGear?<p className="text-xs text-muted">{language==="ar"?"المصدر لم يرسل قسم عتاد الحاكم في آخر مزامنة.":"The source did not return a Governor Gear section in the last sync."}</p>:<>
      {governorGearItems.length>0?<div className="grid gap-2 sm:grid-cols-2">{governorGearItems.map((item:any,index:number)=><div key={item.equipid??item.slot??index} className="rounded-xl bg-panel2 p-3">
       <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{item.name??item.slot??(language==="ar"?"قطعة عتاد":"Gear item")}</b><Badge>{item.quality??"—"}</Badge></div>
       <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        <div><p className="text-muted">{language==="ar"?"الفئة":"Tier"}</p><b>{item.tier??"—"}</b></div>
        <div><p className="text-muted">{language==="ar"?"النجوم":"Stars"}</p><b>{item.star??"—"}</b></div>
        <div><p className="text-muted">{language==="ar"?"مستوى التطوير":"Strength"}</p><b>{item.strength_level??"—"}</b></div>
        <div><p className="text-muted">{language==="ar"?"النقاط":"Score"}</p><b>{item.score??"—"}</b></div>
        <div className="col-span-2 sm:col-span-2"><p className="text-muted">{language==="ar"?"القتال":"Combat"}</p><b>{item.combat==null?"—":typeof item.combat==="object"?JSON.stringify(item.combat):String(item.combat)}</b></div>
       </div>
      </div>)}</div>:<p className="text-xs text-muted">{language==="ar"?"لا توجد قطع عتاد في الرد الحالي من المصدر.":"No Governor Gear items were included in the current provider response."}</p>}
      <div className="space-y-2 rounded-xl border border-line p-3">
       <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{language==="ar"?"التمائم / Gems":"Governor Charms / Gems"}</b><Badge>{governorCharms.length}</Badge></div>
       {governorCharms.length>0?<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{governorCharms.map((gem:any,index:number)=><div key={gem.id??index} className="rounded-lg bg-panel2 px-3 py-2 text-xs"><b>{gem.slot??(language==="ar"?"خانة غير محددة":"Unknown slot")}</b><p className="mt-1 text-muted">ID: {gem.id??"—"}</p>{(gem.governor_gear_name??gem.gear_name)&&<p className="mt-1 truncate text-muted">{gem.governor_gear_name??gem.gear_name}</p>}</div>)}</div>:<p className="text-xs text-muted">{language==="ar"?"المصدر لم يرسل بيانات Gems/تمائم في هذا الرد.":"The provider returned no gem/charm entries in this response."}</p>}
       <p className="text-[10px] leading-5 text-muted">{language==="ar"?"ملاحظة: توثيق MightPulse الحالي يرسل للـGems الخانة والـID فقط، ولا يوفّر مستوى التميمة أو قيمتها.":"Note: the current MightPulse schema exposes gem slot and ID only; it does not provide charm level or stats."}</p>
      </div>
     </>}
    </div>
    <p className="text-[10px] text-muted">{language==="ar"?"آخر استيراد: ":"Imported: "}{profile.synced_at?new Date(profile.synced_at).toLocaleString(language):"—"}{profile.age_seconds!=null?" · "+profile.age_seconds+"s":""}</p>
   </Card>;
  })()}
 </div>;
}

export function SettingsPage({onLanguageChange}:{onLanguageChange:(l:Language)=>void}) {
 const {user,language,t}=useAppContext();
 const [busy,setBusy]=useState(false);
 const [deleteConfirm,setDeleteConfirm]=useState("");
 const [newPassword,setNewPassword]=useState("");
 const [confirmPassword,setConfirmPassword]=useState("");
 const [passwordBusy,setPasswordBusy]=useState(false);

 const deleteAccount=async()=>{
  if(deleteConfirm!=="DELETE")return;
  setBusy(true);
  try{
   const {data,error}=await supabase.functions.invoke("delete-account",{body:{confirm:"DELETE"}});
   if(error)throw error;
   if(data?.ok!==true)throw new Error("Account deletion was not confirmed by the server.");
   localStorage.removeItem("kcl_active_account");
   await signOutUser(supabase.auth);
  }catch(e){toast.error(e instanceof Error?e.message:"Account deletion failed.");setBusy(false);}
 };
 const saveLanguage=async(l:Language)=>{
  onLanguageChange(l);setBusy(true);
  const {error}=await supabase.auth.updateUser({data:{language:l}});
  if(error)toast.error(error.message);else toast.success(t("languageSaved"));
  setBusy(false);
 };
 const updatePassword=async()=>{
  if(!newPassword||!confirmPassword){toast.error(language==="ar"?"اكتب كلمة المرور الجديدة وأكدها أولًا.":"Enter and confirm the new password first.");return;}
  if(newPassword!==confirmPassword){toast.error(language==="ar"?"كلمتا المرور غير متطابقتين.":"Passwords do not match.");return;}
  if(!isStrongPassword(newPassword)){toast.error(passwordSafetyMessage(new Error("password_weak"),language==="ar"?"ar":"en"));return;}
  setPasswordBusy(true);
  try{
   await assertPasswordSafe(newPassword);
   const {error}=await supabase.auth.updateUser({password:newPassword});
   if(error)throw error;
   setNewPassword("");setConfirmPassword("");
   toast.success(language==="ar"?"تم تحديث كلمة المرور":"Password updated successfully");
  }catch(error){toast.error(passwordSafetyMessage(error,language==="ar"?"ar":"en"));}
  finally{setPasswordBusy(false);}
 };
 const exportData=async()=>{
  setBusy(true);
  try {
   const tables=["player_accounts","account_records","account_change_log","account_snapshots","account_sync_runs"] as const;
   const entries=await Promise.all(tables.map(async table=>{
    const rows: unknown[]=[];
    const pageSize=1000;
    for(let from=0;;from+=pageSize){
     const {data,error}=await supabase.from(table).select("*").order("id",{ascending:true}).range(from,from+pageSize-1);
     if(error)throw error;
     const page=data??[];
     rows.push(...page);
     if(page.length<pageSize)break;
    }
    return [table,rows] as const;
   }));
   const payload={exported_at:new Date().toISOString(),...Object.fromEntries(entries)};
   const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
   const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="kingshot-commander-export.json";a.click();URL.revokeObjectURL(url);
   toast.success(t("exportPrepared"));
  } catch(e){toast.error(e instanceof Error?e.message:t("error"));}
  finally{setBusy(false);}
 };
 return <div className="max-w-3xl space-y-4"><div><h2 className="text-xl font-bold">{t("settings")}</h2><p className="mt-1 text-sm text-muted">{t("workspacePreferences")}</p></div>
  <Card><div className="mb-4 flex items-center gap-2"><Settings2 className="text-gold" size={18}/><h3 className="font-bold">{t("language")}</h3></div><Field label={t("language")}><select disabled={busy} className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={language} onChange={e=>saveLanguage(e.target.value as Language)}><option value="en">English</option><option value="ar">العربية</option></select></Field></Card>
  <Card className="space-y-3"><div className="flex items-center gap-2"><Settings2 className="text-gold" size={18}/><h3 className="font-bold">{language==="ar"?"تغيير كلمة المرور":"Change password"}</h3></div><p className="text-xs leading-5 text-muted">{language==="ar"?"استخدم 12 حرفًا على الأقل مع حرف كبير وصغير ورقم ورمز خاص. إذا وصلت من رابط الاستعادة، أدخل كلمة المرور الجديدة هنا.":"Use at least 12 characters with uppercase, lowercase, a number and a symbol. If you arrived from a password reset email, enter your new password here."}</p><Field label={language==="ar"?"كلمة المرور الجديدة":"New password"}><Input type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="••••••••••••"/></Field><Field label={language==="ar"?"تأكيد كلمة المرور":"Confirm password"}><Input type="password" autoComplete="new-password" minLength={12} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="••••••••••••"/></Field><div className="flex justify-end"><Button variant="primary" disabled={passwordBusy||!newPassword||!confirmPassword} onClick={updatePassword}>{passwordBusy?(language==="ar"?"جارٍ التحديث":"Updating…"):(language==="ar"?"تحديث كلمة المرور":"Update password")}</Button></div></Card>
  <Card><div className="mb-2 flex items-center gap-2"><Download className="text-gold" size={18}/><h3 className="font-bold">{t("export")}</h3></div><p className="mb-4 text-sm text-muted">{t("exportDescription")}</p><Button variant="primary" disabled={busy} onClick={exportData}><Download size={16}/>{busy?t("loading"):t("export")}</Button></Card>
  <Card className="border border-red-500/30"><div className="flex items-center gap-2 text-red-300"><Trash2 size={17}/><h3 className="font-bold">{language==="ar"?"حذف مساحة العمل والحساب":"Delete account and workspace"}</h3></div><p className="mt-2 text-sm leading-6 text-muted">{language==="ar"?"سيؤدي هذا إلى حذف حساب تسجيل الدخول وكل حسابات اللعبة والسجلات والنسخ المحفوظة المرتبطة به نهائيًا. لا يمكن التراجع عن العملية.":"This permanently deletes your sign-in account and all linked game accounts, records, snapshots and history. This cannot be undone."}</p><Field label={language==="ar"?"اكتب DELETE للتأكيد":"Type DELETE to confirm"}><Input value={deleteConfirm} onChange={e=>setDeleteConfirm(e.target.value)} placeholder="DELETE" /></Field><div className="mt-3 flex justify-end"><Button variant="primary" disabled={busy||deleteConfirm!=="DELETE"} onClick={deleteAccount}><Trash2 size={16}/>{language==="ar"?"حذف نهائي":"Permanently delete"}</Button></div></Card>\n  <Card><p className="text-xs text-muted">{t("signedInAs")}</p><p className="mt-1 font-semibold">{user?.email??"—"}</p><p className="mt-2 text-xs text-muted">{t("publicKeyNote")}</p></Card>
 </div>;
}