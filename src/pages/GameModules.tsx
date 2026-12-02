import {useEffect,useMemo,useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {Shield,PawPrint,CalendarDays,Plus,Star} from "lucide-react";
import {toast} from "sonner";
import {Badge,Button,Card,Dialog,EmptyState,Field,Input} from "../components/ui";
import {useAppContext} from "../lib/app-context";
import {supabase} from "../lib/supabase";
import {HEROES,PETS} from "../lib/game-data";
import type {AccountRecord} from "../lib/types";
const slots=["Helmet","Gloves","Chest","Boots"];
function starStageForCard(d:any,i:number){const stage=d.star_stage==null?Math.max(0,Math.min(30,Math.round(Number(d.stars??0)*6))):Number(d.star_stage);return stage>=(i+1)*6;}
function useRecords(accountId:string|undefined,category:string){return useQuery({queryKey:["records",accountId,category],enabled:!!accountId,queryFn:async()=>{const {data,error}=await supabase.from("account_records").select("*").eq("account_id",accountId!).eq("category",category);if(error)throw error;return (data??[]) as AccountRecord[];}})}
export function HeroesManagerPage(){
 const {activeAccount,t,language}=useAppContext();const qc=useQueryClient();const q=useRecords(activeAccount?.id,"heroes");
 const [generation,G]=useState("");const [selectedHero,H]=useState("");const [editing,E]=useState<any>(null);const [dialogOpen,D]=useState(false);
 const [starStage,SS]=useState(0);const [gear,SG]=useState(slots.map(slot=>({slot,enhancement:"",mastery:""})));
 const records=q.data??[];const saved=new Map(records.map(r=>[r.record_name.toLowerCase(),r]));const ar=language==="ar";
 const available=useMemo(()=>HEROES.filter(h=>String(h.generation)===generation&&!saved.has(h.name.toLowerCase())),[generation,records]);
 const selected=editing??HEROES.find(h=>h.name===selectedHero)??null;
 const reset=(h:any|null)=>{const d=(h?saved.get(h.name.toLowerCase())?.data:{}) as any??{};SS(d.star_stage==null?Math.max(0,Math.min(30,Math.round(Number(d.stars??0)*6))):Math.max(0,Math.min(30,Number(d.star_stage))));SG(slots.map(slot=>{const x=(d.gear??[]).find((g:any)=>g.slot===slot)||{};return {slot,enhancement:x.enhancement==null?"":String(x.enhancement),mastery:x.mastery==null?"":String(x.mastery)}}));};
 const openAdd=()=>{E(null);H("");G("");reset(null);D(true);};
 const openEdit=(h:any)=>{E(h);H(h.name);G(String(h.generation));reset(h);D(true);};
 const mutation=useMutation({mutationFn:async()=>{if(!selected)throw Error(ar?"اختر البطل أولًا":"Choose a hero first");const old=saved.get(selected.name.toLowerCase());const payload={record_name:selected.name,data:{...(old?.data??{}),hero_name:selected.name,troop_type:selected.troop,generation:selected.generation,rarity:selected.rarity,stars:Math.floor(starStage/6),star_stage:starStage,gear:gear.map(x=>({...x,enhancement:x.enhancement===""?null:Number(x.enhancement),mastery:x.mastery===""?null:Number(x.mastery)}))}};const res=old?await supabase.from("account_records").update(payload).eq("id",old.id).eq("account_id",activeAccount!.id):await supabase.from("account_records").insert({account_id:activeAccount!.id,category:"heroes",...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"heroes"]});D(false);E(null);H("");toast.success(ar?"تم حفظ البطل":"Hero saved");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t("heroes")}</h2><p className="text-sm text-muted">{ar?"أضف أبطالك الأساسيين فقط — من غير حد أقصى":"Track only your main heroes — add as many as you need"}</p></div><Button variant="primary" onClick={openAdd} ><Plus size={16}/>{ar?"إضافة بطل":"Add hero"} <span className="ms-1 text-xs opacity-75">{records.length}</span></Button></div>
  {records.length===0?<EmptyState title={ar?"لم تضف أبطالًا بعد":"No heroes added yet"} detail={ar?"اضغط إضافة بطل، واختر الجيل ثم البطل الذي تريد متابعته.":"Select Add hero, choose a generation, then pick the hero you want to track."}/>:<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{records.map(r=>{const d=(r.data??{}) as any;const h=HEROES.find(x=>x.name.toLowerCase()===r.record_name.toLowerCase());return <Card key={r.id}><div className="flex justify-between gap-2"><div><b>{r.record_name}</b><p className="text-xs text-muted">{ar?"الجيل ":"Gen "}{d.generation??h?.generation??"—"} · {ar?({infantry:"مشاة",cavalry:"فرسان",archers:"رماة"} as any)[d.troop_type??h?.troop]??"—":d.troop_type??h?.troop??"—"}</p></div><Badge>{d.star_stage==null&&d.stars==null?"—":<span className="flex items-center gap-1">{Array.from({length:5},(_,i)=><Star key={i} size={13} className={starStageForCard(d,i)?"fill-gold text-gold":"text-muted/40"}/>)} <span>{d.star_stage==null?Math.round(Number(d.stars??0)*6):Number(d.star_stage)}/30</span></span>}</Badge></div><div className="mt-3 rounded-xl bg-panel2 p-3"><div className="mb-2 flex gap-2 text-xs text-muted"><Shield size={14}/>{ar?"العتاد":"Hero Gear"}</div><div className="grid grid-cols-2 gap-2 text-xs">{slots.map(s=>{const x=(d.gear??[]).find((g:any)=>g.slot===s);return <span key={s}>{ar?({Helmet:"خوذة",Gloves:"قفازات",Chest:"درع",Boots:"حذاء"} as any)[s]:s}: {x?.enhancement??"—"}{x?.mastery!=null?" / M"+x.mastery:""}</span>})}</div></div><Button className="mt-3 w-full" onClick={()=>openEdit(h??{name:r.record_name,generation:d.generation,troop:d.troop_type,rarity:d.rarity})}>{ar?"تعديل بيانات البطل":"Edit hero"}</Button></Card>})}</div>}
  <Dialog open={dialogOpen} onOpenChange={v=>{D(v);if(!v){E(null);H("");}}} title={editing?.name??(ar?"إضافة بطل":"Add hero")}>
   <div className="space-y-3">
    {!editing&&<><Field label={ar?"اختر جيل البطل":"Choose hero generation"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={generation} onChange={e=>{G(e.target.value);H("");}}><option value="">{ar?"اختر الجيل":"Select generation"}</option>{Array.from(new Set(HEROES.map(h=>h.generation))).sort((a,b)=>a-b).map(g=><option key={g} value={String(g)}>Generation {g}</option>)}</select></Field><Field label={ar?"اختر البطل":"Choose hero"}><select disabled={!generation} className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 disabled:opacity-50" value={selectedHero} onChange={e=>{H(e.target.value);reset(HEROES.find(h=>h.name===e.target.value)??null);}}><option value="">{ar?"اختر البطل":"Select hero"}</option>{available.map(h=><option key={h.name} value={h.name}>{h.name} · {h.troop} · {h.rarity}</option>)}</select></Field>{generation&&available.length===0&&<p className="text-xs text-muted">{ar?"كل أبطال هذا الجيل مضافون بالفعل.":"All heroes from this generation have already been added."}</p>}</>}
    {selected&&<><div className="rounded-xl bg-panel2 p-3 text-sm"><b>{selected.name}</b><p className="text-xs text-muted">Gen {selected.generation} · {selected.troop} · {selected.rarity}</p></div><div className="space-y-2"><Field label={ar?"ترقية النجوم — كل نجمة 6 درجات":"Star ascension — 6 tiers per star"}><div className="grid grid-cols-5 gap-2">{Array.from({length:5},(_,i)=><div key={i} className="rounded-xl bg-panel2 p-2 text-center"><Star size={22} className={"mx-auto "+(starStage>i*6?"fill-gold text-gold":"text-muted/40")}/><div className="mt-2 grid grid-cols-3 gap-1">{Array.from({length:6},(_,j)=>{const stage=i*6+j+1;const costs=[[1,1,2,2,2,2],[5,5,5,5,5,15],[15,15,15,15,15,40],[40,40,40,40,40,100],[100,100,100,100,100,100]];return <button key={j} type="button" title={(ar?"الدرجة ":"Tier ")+(j+1)+" · "+costs[i][j]+" "+(ar?"شظية":"shards")} aria-label={"Star "+(i+1)+" tier "+(j+1)} onClick={()=>SS(stage)} className={"h-5 rounded-md text-[10px] font-bold "+(starStage>=stage?"bg-gold text-[#17130a]":"bg-panel3 text-muted hover:bg-gold/20")}>{j+1}</button>})}</div><p className="mt-1 text-[10px] text-muted">{i+1}★</p></div>)}</div></Field><p className="text-xs text-muted">{ar?"التقدم الحالي: ":"Current progress: "}<b>{Math.floor(starStage/6)}★ · {starStage%6}/6</b> {ar?"— اضغط على أي درجة لتحديد تقدمك.":"— tap any tier to set progress."}</p><div className="flex flex-wrap gap-2"><Button size="sm" onClick={()=>SS(0)}>{ar?"إعادة ضبط":"Reset"}</Button><Button size="sm" onClick={()=>SS(30)}>MAX ★★★★★</Button></div></div>{gear.map((g,i)=><div key={g.slot} className="grid grid-cols-3 gap-2"><div className="self-end pb-3 text-xs text-muted">{ar?({Helmet:"خوذة",Gloves:"قفازات",Chest:"درع",Boots:"حذاء"} as any)[g.slot]:g.slot}</div><Field label={ar?"التطوير":"Enhancement"}><Input value={g.enhancement} onChange={e=>SG(p=>p.map((x,j)=>i===j?{...x,enhancement:e.target.value}:x))}/></Field><Field label="Mastery"><Input value={g.mastery} onChange={e=>SG(p=>p.map((x,j)=>i===j?{...x,mastery:e.target.value}:x))}/></Field></div>)}</>}
    <div className="flex justify-end gap-2"><Button onClick={()=>D(false)}>{t("cancel")}</Button><Button variant="primary" disabled={!selected||mutation.isPending} onClick={()=>mutation.mutate()}>{mutation.isPending?(ar?"جارٍ الحفظ":"Saving…"):t("save")}</Button></div>
   </div>
  </Dialog>
 </div>;
}

const gearStats=(level:number,mastery:number)=>{
 const l=Math.max(0,Math.min(200,level));
 const base=l<=100?15+l*.35:50+(l-100)*.5;
 return base*(1+Math.max(0,Math.min(20,mastery))*.1);
};
const widgetCost=(from:number,to:number)=>Array.from({length:Math.max(0,to-from)},(_,i)=>(from+i+1)*5).reduce((a,b)=>a+b,0);
export function HeroGearPlannerPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const q=useRecords(activeAccount?.id,"heroes");const records=q.data??[];
 const [heroName,H]=useState("");const [slot,S]=useState("Helmet");
 const [enhancement,E]=useState("0");const [mastery,M]=useState("0");
 const [targetEnhancement,TE]=useState("1");const [targetMastery,TM]=useState("0");
 const [weapon,W]=useState("0");const [targetWeapon,TW]=useState("0");const [event,setEvent]=useState<"hog"|"sg">("hog");
 const [stats,ST]=useState({attack:"",defense:"",health:"",lethality:""});
 const hero=HEROES.find(x=>x.name===heroName);
 const record=records.find(r=>r.record_name.toLowerCase()===heroName.toLowerCase());
 const data=(record?.data??{}) as any;
 useEffect(()=>{if(!heroName&&HEROES.length)H(HEROES[0].name)},[heroName]);
 useEffect(()=>{
  if(!heroName)return;
  const d=(records.find(r=>r.record_name.toLowerCase()===heroName.toLowerCase())?.data??{}) as any;
  const g=(d.gear??[]).find((x:any)=>x.slot===slot)??{};
  E(g.enhancement==null?"0":String(g.enhancement));M(g.mastery==null?"0":String(g.mastery));
  W(d.weapon_level==null?"0":String(d.weapon_level));
  ST({attack:d.stats?.attack==null?"":String(d.stats.attack),defense:d.stats?.defense==null?"":String(d.stats.defense),health:d.stats?.health==null?"":String(d.stats.health),lethality:d.stats?.lethality==null?"":String(d.stats.lethality)});
 },[heroName,slot,records]);
 const save=useMutation({mutationFn:async()=>{
  if(!activeAccount||!hero)throw Error("Select a hero");
  const existing=(data.gear??[]) as any[];const nextGear=existing.filter((x:any)=>x.slot!==slot);
  nextGear.push({slot,enhancement:Number(enhancement),mastery:Number(mastery)});
  const payload={record_name:hero.name,data:{...data,hero_name:hero.name,troop_type:hero.troop,generation:hero.generation,rarity:hero.rarity,gear:nextGear,weapon_level:Number(weapon),stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v===""?null:Number(v)]))}};
  const res=record?await supabase.from("account_records").update(payload).eq("id",record.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"heroes",...payload});
  if(res.error)throw res.error;
 },onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"heroes"]});toast.success(ar?"تم حفظ بيانات البطل":"Hero details saved");},onError:e=>toast.error(e.message)});
 const valid=Number(enhancement)>=0&&Number(enhancement)<=200&&Number(mastery)>=0&&Number(mastery)<=20&&Number(targetEnhancement)>=Number(enhancement)&&Number(targetEnhancement)<=200&&Number(targetMastery)>=Number(mastery)&&Number(targetMastery)<=20&&Number(weapon)>=0&&Number(weapon)<=10&&Number(targetWeapon)>=Number(weapon)&&Number(targetWeapon)<=10;
 const currentStat=gearStats(Number(enhancement),Number(mastery));const projected=gearStats(Number(targetEnhancement),Number(targetMastery));
 const widgets=widgetCost(Number(weapon),Number(targetWeapon));
 const masteryLevels=Array.from({length:Math.max(0,Number(targetMastery)-Number(mastery))},(_,i)=>Number(mastery)+i+1);
 const forgehammersRequired=masteryLevels.reduce((sum,level)=>sum+level*10,0);
 const mythicGearForMastery=masteryLevels.reduce((sum,level)=>sum+Math.max(0,level-10),0);
 const ascensionNeeded=Number(enhancement)<101&&Number(targetEnhancement)>=101?2:0;
 const imbuementLevels=[120,140,160,180,200];const mithrilCosts=[10,20,30,40,50];const gearCosts=[3,5,5,10,10];
 const imbuementIndices=imbuementLevels.map((level,i)=>Number(enhancement)<level&&Number(targetEnhancement)>=level?i:-1).filter(i=>i>=0);
 const mithrilRequired=imbuementIndices.reduce((sum,i)=>sum+mithrilCosts[i],0);
 const mythicGearForImbuement=imbuementIndices.reduce((sum,i)=>sum+gearCosts[i],0);
 const eventPoints=event==="hog"?forgehammersRequired*150000+widgets*300000+mithrilRequired*1500000:forgehammersRequired*4000+widgets*8000+mithrilRequired*40000;
 
 const affectedStat=(slot==="Helmet"||slot==="Boots")?"lethality":"health";
 const statGain=projected-currentStat;
 const projectedTotal=stats[affectedStat]===""?null:Number(stats[affectedStat])+statGain;
 const requiredMastery=Number(targetEnhancement)>=200?15:Number(targetEnhancement)>=180?14:Number(targetEnhancement)>=160?13:Number(targetEnhancement)>=140?12:Number(targetEnhancement)>=120?11:Number(targetEnhancement)>=101?10:0;
 const masteryReady=Number(targetMastery)>=requiredMastery;
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"معدات البطل والحاسبة":"Hero Gear & Upgrade Calculator"}</h2><p className="text-sm text-muted">{ar?"اختار البطل، سجل عتاده وسلاحه وإحصائياته، وشوف الزيادة المتوقعة قبل الترقية.":"Select a hero, save gear, exclusive weapon and stats, then preview upgrade gains."}</p></div>
  <Card className="grid gap-3 sm:grid-cols-2">
   <Field label={ar?"اختيار البطل":"Select hero"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={heroName} onChange={e=>H(e.target.value)}>{HEROES.map(h=><option key={h.name} value={h.name}>{h.name} · Gen {h.generation}</option>)}</select></Field>
   <div className="rounded-xl bg-panel2 p-3"><b>{hero?.name??"—"}</b><p className="text-xs text-muted">{hero?(ar?({infantry:"مشاة",cavalry:"فرسان",archers:"رماة"} as any)[hero.troop]:hero.troop)+" · Gen "+hero.generation+" · "+hero.rarity:""}</p><p className="mt-1 text-xs text-muted">{ar?"النجوم الحالية":"Current stars"}: {data.star_stage==null?(data.stars??"—"):Math.floor(Number(data.star_stage)/6)+"★ · "+(Number(data.star_stage)%6)+"/6"}</p></div>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"عتاد البطل":"Hero Gear"}</h3>
   <Field label={ar?"قطعة العتاد":"Gear piece"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={slot} onChange={e=>S(e.target.value)}>{slots.map(s=><option key={s} value={s}>{ar?({Helmet:"الخوذة",Gloves:"القفازات",Chest:"الدرع",Boots:"الحذاء"} as any)[s]:s}</option>)}</select></Field>
   <div className="grid gap-3 sm:grid-cols-2">
    <Field label={ar?"التطوير الحالي":"Current enhancement"}><Input type="number" min="0" max="200" value={enhancement} onChange={e=>E(e.target.value)}/></Field>
    <Field label="Mastery"><Input type="number" min="0" max="20" value={mastery} onChange={e=>M(e.target.value)}/></Field>
    <Field label={ar?"التطوير بعد الترقية":"Target enhancement"}><Input type="number" min="0" max="200" value={targetEnhancement} onChange={e=>TE(e.target.value)}/></Field>
    <Field label={ar?"Mastery بعد الترقية":"Target mastery"}><Input type="number" min="0" max="20" value={targetMastery} onChange={e=>TM(e.target.value)}/></Field>
   </div>
   <div className="rounded-xl bg-panel2 p-3 text-sm"><p>{ar?"قيمة القطعة الحالية":"Current piece stat"}: <b>{currentStat.toFixed(2)}%</b></p><p>{ar?"بعد الترقية":"After upgrade"}: <b>{projected.toFixed(2)}%</b></p><p className="text-emerald-400">{ar?"الزيادة المتوقعة":"Projected gain"}: <b>+{(projected-currentStat).toFixed(2)} نقطة مئوية</b></p><p>{ar?(affectedStat==="health"?"الصحة بعد الترقية":"الفتك بعد الترقية"):(affectedStat==="health"?"Health after upgrade":"Lethality after upgrade")}: <b>{projectedTotal===null?"—":projectedTotal.toFixed(2)+"%"}</b></p></div>
   <p className="text-xs text-muted">{ar?"حساب تقديري لقيمة Health/Lethality حسب مستوى القطعة وMastery. لا يشمل زيادات Attack/Defense الثابتة الناتجة عن Imbuement.":"Estimate of gear Health/Lethality from enhancement and mastery. Flat Attack/Defense Imbuement bonuses are not included."}</p>{requiredMastery>0&&<p className={masteryReady?"text-xs text-emerald-400":"text-xs text-amber-400"}>{ar?"الـMastery المطلوبة للهدف: ":"Mastery required for target: "}{requiredMastery}{masteryReady?" ✓":ar?" — زوّد الـMastery قبل الوصول للهدف":" — raise Mastery before reaching this target"}</p>}
  </Card>
  {hero?.rarity==="Mythic"&&<Card className="space-y-3">
   <h3 className="font-semibold">{ar?"سلاح البطل الحصري":"Hero Exclusive Weapon"}</h3>
   <div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"مستوى السلاح الحالي (0–10)":"Current weapon level (0–10)"}><Input type="number" min="0" max="10" value={weapon} onChange={e=>W(e.target.value)}/></Field><Field label={ar?"المستوى المستهدف":"Target weapon level"}><Input type="number" min="0" max="10" value={targetWeapon} onChange={e=>TW(e.target.value)}/></Field></div>
   <div className="rounded-xl bg-panel2 p-3 text-sm"><p>{ar?"Widgets المطلوبة":"Widgets required"}: <b>{widgets}</b></p><p className="text-xs text-muted">{ar?"تكلفة السلاح من المستوى الحالي للمستهدف؛ كل بطل يستخدم Widget الخاص به.":"Cost from current to target level; each hero uses their own exclusive Widget."}</p></div>
  </Card>}
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"الموارد ونقاط الحدث":"Upgrade materials & event points"}</h3>
   <Field label={ar?"الحدث":"Event"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value as any)}><option value="hog">Hall of Governors</option><option value="sg">Strongest Governor</option></select></Field>
   <div className="grid grid-cols-2 gap-2">
    {[[ar?"Forgehammers":"Forgehammers",forgehammersRequired],[ar?"Mythic Gear للـMastery":"Mythic Gear for Mastery",mythicGearForMastery],[ar?"Mithril للـImbuement":"Mithril for Imbuement",mithrilRequired],[ar?"Mythic Gear للترقية الحمراء":"Mythic Gear for Ascension / Imbuement",ascensionNeeded+mythicGearForImbuement]].map(([label,value]:any)=><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{label}</p><b className="text-lg tabular-nums">{Number(value).toLocaleString()}</b></div>)}
   </div>
   <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"نقاط الحدث المتوقعة":"Estimated event points"}</p><b className="text-2xl tabular-nums">{Math.round(eventPoints).toLocaleString()}</b><p className="text-xs text-muted">{ar?"مبنية على عدد الـForgehammers والـWidgets والـMithril المطلوبة.":"Based on calculated Forgehammers, Widgets and Mithril requirements."}</p></div>
   <p className="text-xs text-muted">{ar?"قوة الحساب الكلية من Hero Gear لم تُعرض كرقم هنا لأن جدول القوة التفصيلي لكل مستوى/قطعة لم يُدمج بعد؛ المعروض أعلاه تكلفة المواد ونقاط الحدث فقط.":"Total account power from Hero Gear is not shown yet because the full per-level/per-piece power table has not been integrated. The values above are material requirements and event points only."}</p>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"إحصائيات البطل الحالية":"Hero stats"}</h3>
   <div className="grid grid-cols-2 gap-3">{(["attack","defense","health","lethality"] as const).map(k=><Field label={ar?({attack:"الهجوم",defense:"الدفاع",health:"الصحة",lethality:"الفتك"} as any)[k]:k[0].toUpperCase()+k.slice(1)}><Input type="number" value={stats[k]} onChange={e=>ST(p=>({...p,[k]:e.target.value}))} placeholder="—"/></Field>)}</div>
   <p className="text-xs text-muted">{ar?"أدخل القيم الظاهرة في صفحة البطل داخل اللعبة. الحقول الفارغة تظل غير معروفة.":"Enter values shown in the in-game hero stats screen. Blank values remain unknown."}</p>
  </Card>
  <div className="flex justify-end"><Button variant="primary" disabled={save.isPending||!valid} onClick={()=>save.mutate()}>{save.isPending?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ بيانات البطل":"Save hero data")}</Button></div>
 </div>;
}

export function PetsManagerPage(){const {activeAccount,t,language}=useAppContext();const qc=useQueryClient();const q=useRecords(activeAccount?.id,"pets");const [edit,E]=useState<any>(null);const [level,L]=useState("");const [skillLevel,SL]=useState("");const records=q.data??[];const saved=new Map(records.map(r=>[r.record_name.toLowerCase(),r]));const m=useMutation({mutationFn:async()=>{const old=saved.get(edit.name.toLowerCase());const n=level===""?null:Number(level);const sn=skillLevel===""?null:Number(skillLevel);if(n!==null&&(!Number.isFinite(n)||n<0||n>edit.maxLevel))throw Error("Invalid level");if(sn!==null&&(!Number.isInteger(sn)||sn<0||sn>Math.floor(edit.maxLevel/10)))throw Error("Invalid skill level");const payload={record_name:edit.name,data:{...(old?.data??{}),pet_name:edit.name,generation:edit.generation,level:n,skill_level:sn,max_level:edit.maxLevel,skill:edit.skill}};const res=old?await supabase.from("account_records").update(payload).eq("id",old.id).eq("account_id",activeAccount!.id):await supabase.from("account_records").insert({account_id:activeAccount!.id,category:"pets",...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"pets"]});E(null);toast.success(language==="ar"?"تم الحفظ":"Saved");},onError:e=>toast.error(e.message)});if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;return <div className="space-y-4"><div><h2 className="text-xl font-bold">{t("pets")}</h2><p className="text-sm text-muted">{language==="ar"?"الحيوانات والمهارات والمستوى الحالي":"Pets, signature skills and current levels"}</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{PETS.map(p=>{const d=(saved.get(p.name.toLowerCase())?.data??{}) as any;return <Card key={p.name}><div className="flex justify-between"><b><PawPrint className="mr-2 inline text-gold" size={16}/>{p.name}</b><div className="flex gap-1"><Badge>Gen {p.generation}</Badge>{d.owned===true&&<Badge>{language==="ar"?"مملوك":"Owned"}</Badge>}</div></div><p className="mt-3 min-h-12 text-xs leading-5 text-muted">{p.skill}</p><div className="mt-3 flex items-center justify-between text-sm"><span>{language==="ar"?"المستوى":"Level"}: {d.level??"—"} / {p.maxLevel} · {language==="ar"?"المهارة":"Skill"} {d.skill_level??(d.level==null?"—":Math.floor(Number(d.level)/10))}</span><Button size="sm" onClick={()=>{E(p);L(d.level==null?"":String(d.level));SL(d.skill_level==null?(d.level==null?"":String(Math.floor(Number(d.level)/10))):String(d.skill_level))}}>{language==="ar"?"تعديل":"Edit"}</Button></div></Card>})}</div><Dialog open={!!edit} onOpenChange={v=>!v&&E(null)} title={edit?.name??""}><div className="space-y-3"><Field label={language==="ar"?"مستوى المهارة (كل مستوى = 10 ليفل)":"Skill level (each level = 10 pet levels)"}><Input type="number" min="0" max={edit?Math.floor(edit.maxLevel/10):10} step="1" value={skillLevel} onChange={e=>{SL(e.target.value);if(e.target.value!==""&&Number.isFinite(Number(e.target.value)))L(String(Number(e.target.value)*10));}}/></Field><div className="space-y-2"><Field label={language==="ar"?"مستوى الحيوان (تلقائي ويمكن تعديله)":"Pet level (auto-filled, editable)"}><Input type="number" min="0" max={edit?.maxLevel} step="1" value={level} onChange={e=>{L(e.target.value);if(e.target.value!==""&&Number.isFinite(Number(e.target.value)))SL(String(Math.floor(Number(e.target.value)/10)));}}/></Field><div className="flex flex-wrap gap-2"><Button size="sm" onClick={()=>{if(edit){L(String(edit.maxLevel));SL(String(Math.floor(edit.maxLevel/10)));}}}>MAX · {edit?.maxLevel??""}</Button><Button size="sm" onClick={()=>{L("0");SL("0");}}>{language==="ar"?"إعادة ضبط":"Reset"}</Button></div></div><p className="text-xs text-muted">{language==="ar"?"تغيير مستوى المهارة يضبط الليفل تلقائيًا (5 ← 50، 3 ← 30)، ويمكنك تعديل الليفل يدويًا قبل الحفظ.":"Changing skill level auto-sets pet level (5 → 50, 3 → 30). You can still edit the pet level manually before saving."}</p><div className="flex justify-end gap-2"><Button onClick={()=>E(null)}>{t("cancel")}</Button><Button variant="primary" onClick={()=>m.mutate()}>{t("save")}</Button></div></div></Dialog></div>}
const TROOP_TRAINING_DATA:any={
 infantry:[
 [36,27,7,2,12],[58,44,10,3,17],[92,69,17,4,24],[120,90,21,5,32],[156,117,27,6,44],[186,140,33,7,60],[279,210,49,11,83],[558,419,98,21,113],[1394,1046,244,51,131],[2788,2091,488,102,152],[6970,5228,1220,253,180]
 ],
 cavalry:[
 [32,30,7,2,12],[51,48,10,3,17],[81,76,16,4,24],[105,99,21,5,32],[136,129,27,7,44],[163,154,32,8,60],[244,231,48,11,83],[488,461,95,22,113],[1220,1151,237,55,131],[2440,2301,474,109,152],[6099,5751,1185,271,180]
 ],
 archers:[
 [23,34,6,2,12],[36,54,9,4,17],[58,86,15,5,24],[75,111,19,6,32],[97,144,24,8,44],[117,173,29,10,60],[175,258,44,14,83],[349,516,87,28,113],[872,1290,217,70,131],[1743,2579,433,140,152],[4357,6448,1081,349,180]
 ]
};
const fmtTroopDuration=(seconds:number)=>{const n=Math.max(0,Math.floor(seconds));const d=Math.floor(n/86400),h=Math.floor(n%86400/3600),m=Math.floor(n%3600/60),s=n%60;return [d?d+"d":"",h?h+"h":"",m?m+"m":"",!d&&!h&&!m?s+"s":""].filter(Boolean).join(" ")||"0s";};
const fmtTroopNumber=(n:number)=>Math.floor(Math.max(0,n)).toLocaleString();
const TROOP_EVENT_POINTS={hog:[90,120,180,265,385,595,830,1130,1485,1960,2440],kvk:[3,4,5,8,12,18,25,35,45,60,75],sg:[1,2,3,5,7,11,16,23,30,39,49]};
const TROOP_POWER=[3,4,6,9,13,20,28,38,50,66,null];
export function TroopTrainingCalculatorPage(){
 const {language}=useAppContext();const ar=language==="ar";
 const [operation,setOperation]=useState<"train"|"promote">("train");
 const [calcMode,setCalcMode]=useState<"quantity"|"speedups">("quantity");
 const [troop,setTroop]=useState<"infantry"|"cavalry"|"archers">("infantry");
 const [fromTier,setFromTier]=useState(1);const [toTier,setToTier]=useState(2);
 const [quantity,setQuantity]=useState("0");const [available,setAvailable]=useState("0");
 const [speed,setSpeed]=useState("0");const [days,setDays]=useState("0");const [hours,setHours]=useState("0");const [minutes,setMinutes]=useState("0");const [event,setEvent]=useState<"hog"|"kvk"|"sg">("hog");const [t11Power,setT11Power]=useState("");
 const rows=TROOP_TRAINING_DATA[troop] as number[][];
 const target=rows[toTier-1];const source=rows[(operation==="promote"?fromTier:toTier)-1];
 const validTier=operation==="train"||fromTier<toTier;
 const speedPct=Math.max(0,Number(speed)||0);const speedFactor=1+speedPct/100;
 const rawSpeedupSeconds=(Math.max(0,Number(days)||0)*86400)+(Math.max(0,Number(hours)||0)*3600)+(Math.max(0,Number(minutes)||0)*60);
 const perTroopTime=operation==="promote"?Math.max(0,target[4]-source[4]):target[4];
 const adjustedPerTroop=perTroopTime/speedFactor;
 const wanted=Math.max(0,Math.floor(Number(quantity)||0));
 const maxAvailable=Math.max(0,Math.floor(Number(available)||0));
 const speedupTroops=adjustedPerTroop>0?Math.floor(rawSpeedupSeconds/adjustedPerTroop):0;
 const resultCount=calcMode==="quantity"?(operation==="promote"?Math.min(wanted,maxAvailable):wanted):(operation==="promote"?Math.min(speedupTroops,maxAvailable):speedupTroops);
 const costPerTroop=operation==="promote"?target.slice(0,4).map((v:number,i:number)=>Math.max(0,v-source[i])):target.slice(0,4);
 const totalCosts=costPerTroop.map((v:number)=>v*resultCount);
 const totalAdjusted=adjustedPerTroop*resultCount;
 const remainingSpeed=Math.max(0,rawSpeedupSeconds-totalAdjusted);
 const eventValues=(TROOP_EVENT_POINTS as any)[event] as number[];
 const eventPerTroop=operation==="promote"?eventValues[toTier-1]-eventValues[fromTier-1]:eventValues[toTier-1];
 const eventPoints=Math.max(0,eventPerTroop)*resultCount;
 const targetPower=toTier===11?(t11Power.trim()===""?null:Math.max(0,Number(t11Power))):TROOP_POWER[toTier-1];
 const sourcePower=operation==="promote"?(fromTier===11?(t11Power.trim()===""?null:Math.max(0,Number(t11Power))):TROOP_POWER[fromTier-1]):0;
 const powerPerTroop=targetPower===null||sourcePower===null?null:Math.max(0,(targetPower as number)-(sourcePower as number));
 const powerGain=powerPerTroop===null?null:powerPerTroop*resultCount;
 const eventLabels=ar?{hog:"قاعة الحكام",kvk:"الاستعداد لـ KvK",sg:"أقوى حاكم"}:{hog:"Hall of Governors",kvk:"Kingdom of Power",sg:"Strongest Governor"};
 const resources=ar?["طعام","خشب","حجر","حديد"]:["Food","Wood","Stone","Iron"];
 const troopNames=ar?{infantry:"مشاة",cavalry:"فرسان",archers:"رماة"}:{infantry:"Infantry",cavalry:"Cavalry",archers:"Archers"};
 const resourceLabels=resources;
 const setOperationMode=(v:"train"|"promote")=>{setOperation(v);setCalcMode("quantity");if(v==="promote"&&fromTier>=toTier)setFromTier(Math.max(1,toTier-1));};
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"حاسبة القوات":"Troop Calculator"}</h2><p className="text-sm text-muted">{ar?"اختار تدريب قوات جديدة أو ترقية قوات موجودة، والحسابات والموارد بتتحدد تلقائيًا من بيانات اللعبة.":"Choose fresh training or promote existing troops. Costs are calculated from game reference data."}</p></div>
  <div className="grid grid-cols-2 gap-2">
   <Button variant={operation==="train"?"primary":"secondary"} onClick={()=>setOperationMode("train")}>{ar?"تدريب":"Training"}</Button>
   <Button variant={operation==="promote"?"primary":"secondary"} onClick={()=>setOperationMode("promote")}>{ar?"ترقية":"Upgrade"}</Button>
  </div>
  <Card className="space-y-3">
   <div className="grid grid-cols-3 gap-2">{(["infantry","cavalry","archers"] as const).map(k=><Button key={k} size="sm" variant={troop===k?"primary":"secondary"} onClick={()=>setTroop(k)}>{troopNames[k]}</Button>)}</div>
   <div className="grid gap-3 sm:grid-cols-2">
    {operation==="promote"&&<Field label={ar?"من مستوى الجنود":"Current troop tier"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={fromTier} onChange={e=>setFromTier(Number(e.target.value))}>{Array.from({length:10},(_,i)=><option key={i} value={i+1}>T{i+1}</option>)}</select></Field>}
    <Field label={ar?"المستوى المستهدف":"Target tier"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={toTier} onChange={e=>setToTier(Number(e.target.value))}>{Array.from({length:11},(_,i)=><option key={i} value={i+1}>T{i+1}</option>)}</select></Field>
    <Field label={ar?"سرعة التدريب من اللعبة (%)":"In-game training speed (%)"}><Input type="number" min="0" step="0.1" value={speed} onChange={e=>setSpeed(e.target.value)}/></Field>
    <Field label={ar?"الحدث لحساب النقاط":"Event points table"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value as any)}><option value="hog">Hall of Governors</option><option value="kvk">Kingdom of Power</option><option value="sg">Strongest Governor</option></select></Field>
    {toTier===11&&<Field label={ar?"قوة جندي T11 حسب مستوى الذهب الحقيقي":"T11 power from your Truegold camp"}><Input type="number" min="0" value={t11Power} onChange={e=>setT11Power(e.target.value)} placeholder={ar?"أدخل القيمة من معاينة اللعبة":"Read from in-game preview"}/></Field>}
   </div>
   {operation==="promote"&&!validTier&&<p className="text-sm text-red-400">{ar?"مستوى الترقية لازم يكون أعلى من المستوى الحالي.":"Target tier must be higher than current tier."}</p>}
   <div className="grid grid-cols-2 gap-2 pt-1">
    <Button size="sm" variant={calcMode==="quantity"?"primary":"secondary"} onClick={()=>setCalcMode("quantity")}>{ar?"أحسب بالعدد":"By troop quantity"}</Button>
    <Button size="sm" variant={calcMode==="speedups"?"primary":"secondary"} onClick={()=>setCalcMode("speedups")}>{ar?"أحسب بالتسريعات":"By speedups"}</Button>
   </div>
   {calcMode==="quantity"?<div className="grid gap-3 sm:grid-cols-2">
    <Field label={ar?(operation==="train"?"عدد الجنود اللي عايز تدربهم":"عدد الجنود اللي عايز ترقيهم"):(operation==="train"?"Troops to train":"Troops to upgrade")}><Input type="number" min="0" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)}/></Field>
    {operation==="promote"&&<Field label={ar?"عدد الجنود المتاحين عندك":"Available troops at current tier"}><Input type="number" min="0" step="1" value={available} onChange={e=>setAvailable(e.target.value)}/></Field>}
   </div>:<div className="space-y-3">
    <p className="text-sm text-muted">{ar?"اكتب إجمالي التسريعات المتاحة؛ الأداة هتحسب أقصى عدد جنود تقدر تدربهم أو ترقيهم.":"Enter your available speedup inventory; the calculator estimates the maximum troop count."}</p>
    <div className="grid grid-cols-3 gap-2">
     <Field label={ar?"أيام":"Days"}><Input type="number" min="0" value={days} onChange={e=>setDays(e.target.value)}/></Field>
     <Field label={ar?"ساعات":"Hours"}><Input type="number" min="0" value={hours} onChange={e=>setHours(e.target.value)}/></Field>
     <Field label={ar?"دقائق":"Minutes"}><Input type="number" min="0" value={minutes} onChange={e=>setMinutes(e.target.value)}/></Field>
    </div>
    {operation==="promote"&&<Field label={ar?"عدد الجنود المتاحين للترقية":"Available troops to upgrade"}><Input type="number" min="0" step="1" value={available} onChange={e=>setAvailable(e.target.value)}/></Field>}
   </div>}
  </Card>
  <Card className="space-y-3">
   <div className="flex items-center justify-between"><h3 className="font-semibold">{ar?"نتيجة الحساب":"Calculation result"}</h3><Badge>{operation==="train"?(ar?"تدريب":"Training"):(ar?"ترقية":"Upgrade")}</Badge></div>
   <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"عدد الجنود":"Troop count"}</p><p className="text-3xl font-bold tabular-nums">{fmtTroopNumber(validTier?resultCount:0)}</p><p className="text-xs text-muted">{troopNames[troop]} · {operation==="promote"?"T"+fromTier+" → ":""}T{toTier}</p></div>
   <div className="grid grid-cols-2 gap-2">
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"القوة المكتسبة":"Power gained"}</p><b>{powerGain===null?(ar?"مرتبطة بمستوى TG":"TG-dependent"):fmtTroopNumber(powerGain)}</b></div>
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"نقاط الحدث":"Event points · "+eventLabels[event]}</p><b>{fmtTroopNumber(eventPoints)}</b></div>
   </div>
   <div className="grid grid-cols-2 gap-2">
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الوقت بعد السرعة":"Adjusted time"}</p><b>{validTier?fmtTroopDuration(totalAdjusted):"—"}</b></div>
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الوقت لكل جندي":"Time per troop"}</p><b>{validTier?fmtTroopDuration(adjustedPerTroop):"—"}</b></div>
   </div>
   {calcMode==="speedups"&&<p className="text-xs text-muted">{ar?"المتبقي من التسريعات بعد إتمام العدد المحسوب: ":"Speedups remaining after this plan: "}{fmtTroopDuration(remainingSpeed)}</p>}
   <div><h4 className="mb-2 text-sm font-semibold">{ar?"الموارد المطلوبة — محسوبة تلقائيًا":"Required resources — calculated automatically"}</h4><div className="grid grid-cols-2 gap-2">{totalCosts.map((v:number,i:number)=><div key={i} className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{resourceLabels[i]}</p><b className="tabular-nums">{validTier?fmtTroopNumber(v):"—"}</b><p className="text-[10px] text-muted">{ar?"لكل جندي: ":"Per troop: "}{fmtTroopNumber(costPerTroop[i])}</p></div>)}</div></div>
   <p className="text-xs text-muted">{ar?"سرعة التدريب تقلل الوقت فقط ولا تقلل تكلفة الموارد الأساسية. الترقية تحسب فرق التكلفة والوقت بين المستويين.":"Training speed reduces time only, not base resource costs. Promotion uses the difference between source and target tier costs and times."}</p>
  </Card>
 </div>;
}

const GOVERNOR_CHARM_STEPS=[
[5,5,205700,9,625],[40,15,82300,3,1250],[60,40,82000,4,3125],[80,100,82000,3,8750],
[100,200,124000,6,11250],[120,300,124000,5,12500],[140,400,124000,5,12500],[200,400,124000,5,13000],
[300,400,124000,5,14000],[420,420,124000,5,15000],[560,420,124000,5,16000],[580,600,96000,4,18000],
[610,780,96000,4,21000],[645,960,96000,4,24000],[685,1140,96000,4,27000],[730,1320,96000,4,30000],
[780,1500,96000,4,33000],[835,1680,96000,4,36000],[895,1860,96000,4,39000],[960,2040,96000,4,42000],
[1030,2220,96000,4,45000],[1105,2400,96000,4,48000]
];
const CHARM_EVENT_MULTIPLIERS={hog:3500,kvk:70,sg:70,brawl:45,officer:70};
export function GovernorCharmCalculatorPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const [from,setFrom]=useState("0");const [to,setTo]=useState("1");const [count,setCount]=useState("1");const [event,setEvent]=useState("hog");
 const [guides,setGuides]=useState("0");const [designs,setDesigns]=useState("0");
 const a=Math.max(0,Math.min(22,Number(from)||0)),b=Math.max(a,Math.min(22,Number(to)||0)),n=Math.max(0,Math.min(18,Math.floor(Number(count)||0)));
 const steps=GOVERNOR_CHARM_STEPS.slice(a,b);
 const totals=steps.reduce((acc,x)=>({guides:acc.guides+x[0],designs:acc.designs+x[1],power:acc.power+x[2],stats:acc.stats+x[3],score:acc.score+x[4]}),{guides:0,designs:0,power:0,stats:0,score:0});
 const multiplier=(CHARM_EVENT_MULTIPLIERS as any)[event]??3500;
 const nf=(v:number)=>Math.round(v).toLocaleString();
 const eventName=ar?({hog:"قاعة الحكام",kvk:"الاستعداد لـ KvK",sg:"أقوى حاكم",brawl:"معركة التحالف",officer:"مشروع الضباط"} as any)[event]:({hog:"Hall of Governors",kvk:"Kingdom of Power",sg:"Strongest Governor",brawl:"Alliance Brawl",officer:"Officer Project"} as any)[event];
 const save=useMutation({mutationFn:async()=>{
  if(!activeAccount)throw Error("No active account");
  const payload={record_name:"Governor Charms Plan",data:{current_level:a,target_level:b,charm_count:n,event,updated_at:new Date().toISOString()}};
  const old=await supabase.from("account_records").select("id").eq("account_id",activeAccount.id).eq("category","charms").eq("record_name",payload.record_name).maybeSingle();
  const res=old.data?await supabase.from("account_records").update({data:payload.data}).eq("id",old.data.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"charms",...payload});
  if(res.error)throw res.error;
 },onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"charms"]});toast.success(ar?"تم حفظ خطة التمائم":"Charm plan saved");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"حاسبة تمائم الحاكم":"Governor Charm Calculator"}</h2><p className="text-sm text-muted">{ar?"احسب تكلفة وقوة وزيادة الإحصائيات ونقاط الحدث للتمائم من المستوى الحالي إلى الهدف.":"Calculate charm materials, power, stat gain and event points from current to target level."}</p></div>
  <Card className="grid gap-3 sm:grid-cols-2">
   <Field label={ar?"المستوى الحالي":"Current level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={from} onChange={e=>{setFrom(e.target.value);if(Number(e.target.value)>Number(to))setTo(e.target.value)}}>{Array.from({length:23},(_,i)=><option key={i} value={i}>{i===0?(ar?"غير مطوّر":"Not owned"):"Level "+i}</option>)}</select></Field>
   <Field label={ar?"المستوى المستهدف":"Target level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={to} onChange={e=>setTo(e.target.value)}>{Array.from({length:23},(_,i)=><option key={i} value={i} disabled={i<a}>{i===0?(ar?"غير مطوّر":"Not owned"):"Level "+i}</option>)}</select></Field>
   <Field label={ar?"عدد التمائم (حتى 18)":"Number of charms (up to 18)"}><Input type="number" min="0" max="18" value={count} onChange={e=>setCount(e.target.value)}/></Field>
   <Field label={ar?"الحدث":"Event"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value)}><option value="hog">Hall of Governors</option><option value="kvk">Kingdom of Power</option><option value="sg">Strongest Governor</option><option value="brawl">Alliance Brawl</option><option value="officer">Officer Project</option></select></Field>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"المواد المتاحة (اختياري)":"Inventory (optional)"}</h3>
   <div className="grid grid-cols-2 gap-3"><Field label={ar?"أدلة التمائم":"Charm Guides"}><Input type="number" min="0" value={guides} onChange={e=>setGuides(e.target.value)}/></Field><Field label={ar?"تصميمات التمائم":"Charm Designs"}><Input type="number" min="0" value={designs} onChange={e=>setDesigns(e.target.value)}/></Field></div>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"نتيجة الترقية":"Upgrade result"}</h3>
   <div className="grid grid-cols-2 gap-2">
    {[[ar?"أدلة مطلوبة":"Guides required",totals.guides*n],[ar?"تصميمات مطلوبة":"Designs required",totals.designs*n],[ar?"القوة المكتسبة":"Power gained",totals.power*n],[ar?"زيادة الصحة والفتك":"Health & lethality gain",(totals.stats*n).toFixed(2)+"%"]].map(([label,value]:any)=><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{label}</p><b className="text-lg tabular-nums">{typeof value==="number"?nf(value):value}</b></div>)}
   </div>
   <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"نقاط الحدث — "+eventName:"Event points — "+eventName}</p><b className="text-2xl tabular-nums">{nf(totals.score*n*multiplier)}</b><p className="text-xs text-muted">{ar?"مضاعف النقاط لكل نقطة تقييم: ":"Event multiplier per score point: "}{nf(multiplier)}</p></div>
   <div className="grid grid-cols-2 gap-2 text-sm"><p>{ar?"نقص الأدلة: ":"Guides short: "}<b>{nf(Math.max(0,totals.guides*n-(Number(guides)||0)))}</b></p><p>{ar?"نقص التصميمات: ":"Designs short: "}<b>{nf(Math.max(0,totals.designs*n-(Number(designs)||0)))}</b></p></div>
   <p className="text-xs text-muted">{ar?"الحساب يفترض أن كل التمائم المختارة تنتقل بين المستويين نفسيهما. نقاط الأحداث تقديرية حسب جدول الحدث المختار، وتُحتسب في يوم الحدث المناسب فقط.":"Assumes every selected charm moves through the same levels. Event points use the selected event's published scoring multiplier and apply only on its matching scoring day."}</p>
   <div className="flex justify-end"><Button variant="primary" disabled={save.isPending} onClick={()=>save.mutate()}>{ar?"حفظ الخطة للحساب النشط":"Save plan to active account"}</Button></div>
  </Card>
 </div>;
}


const GOVERNOR_GEAR_STEPS=[
[1500,15,0,1125,224400,9.35],[3800,40,0,1875,81600,12.75],[7000,70,0,3000,102000,17],[9700,95,0,4500,102000,21.25],
[1000,10,45,5100,102000,25.5],[1000,10,50,5400,102000,29.75],[1500,15,60,3230,102000,34],[1500,15,70,3230,69360,36.89],
[6500,65,40,3225,69360,39.78],[8000,80,50,3225,69360,42.67],[10000,95,60,3440,69360,45.56],[11000,110,70,3440,69360,48.45],
[13000,130,85,4085,69360,51.34],[15000,160,100,4085,69360,54.23],[22000,220,40,6250,61200,56.78],[23000,230,40,6250,61200,59.33],
[25000,250,45,6250,61200,61.88],[26000,260,45,6250,61200,64.43],[28000,280,45,6250,61200,66.98],[30000,300,55,6250,61200,69.53],
[32000,320,55,6250,61200,72.08],[35000,340,55,6250,61200,74.63],[38000,360,55,6250,61200,77.18],[43000,430,75,6250,61200,79.73],
[45000,460,80,6250,61200,82.28],[48000,500,85,6250,65280,84.83]
];
const GOVERNOR_GEAR_NAMES=["Uncommon","Uncommon ★","Rare","Rare ★","Rare ★★","Rare ★★★","Epic","Epic ★","Epic ★★","Epic ★★★","Epic T1","Epic T1 ★","Epic T1 ★★","Epic T1 ★★★","Mythic","Mythic ★","Mythic ★★","Mythic ★★★","Mythic T1","Mythic T1 ★","Mythic T1 ★★","Mythic T1 ★★★","Mythic T2","Mythic T2 ★","Mythic T2 ★★","Mythic T2 ★★★"];
const GOVERNOR_GEAR_SLOTS=[{key:"coat",name:"Coat",troop:"Infantry"},{key:"pants",name:"Pants",troop:"Infantry"},{key:"belt",name:"Belt",troop:"Archers"},{key:"weapon",name:"Weapon",troop:"Archers"},{key:"cap",name:"Cap",troop:"Cavalry"},{key:"watch",name:"Watch",troop:"Cavalry"}];
const GEAR_EVENT_MULTIPLIERS={hog:1800,kvk:36,sg:36};
export function GovernorGearCalculatorPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const [plans,setPlans]=useState<any>(()=>Object.fromEntries(GOVERNOR_GEAR_SLOTS.map(x=>[x.key,{current:0,target:0}])));
 const [event,setEvent]=useState<"hog"|"kvk"|"sg">("hog");
 const [owned,setOwned]=useState({satin:"0",threads:"0",vision:"0"});
 const nf=(v:number)=>Math.round(v).toLocaleString();
 const updatePlan=(key:string,field:"current"|"target",value:string)=>setPlans((p:any)=>({...p,[key]:{...p[key],[field]:Math.max(0,Math.min(26,Number(value)||0))}}));
 const rows=GOVERNOR_GEAR_SLOTS.map(slot=>{const current=plans[slot.key].current,target=Math.max(current,plans[slot.key].target);const steps=GOVERNOR_GEAR_STEPS.slice(current,target);const total=steps.reduce((a,x)=>({satin:a.satin+x[0],threads:a.threads+x[1],vision:a.vision+x[2],score:a.score+x[3],power:a.power+x[4]}),{satin:0,threads:0,vision:0,score:0,power:0});const stat=(target?GOVERNOR_GEAR_STEPS[target-1][5]:0)-(current?GOVERNOR_GEAR_STEPS[current-1][5]:0);return {...slot,current,target,total,stat};});
 const totals=rows.reduce((a,x)=>({satin:a.satin+x.total.satin,threads:a.threads+x.total.threads,vision:a.vision+x.total.vision,score:a.score+x.total.score,power:a.power+x.total.power,stats:a.stats+x.stat}),{satin:0,threads:0,vision:0,score:0,power:0,stats:0});
 const multiplier=GEAR_EVENT_MULTIPLIERS[event];const eventPoints=totals.score*multiplier;
 const save=useMutation({mutationFn:async()=>{if(!activeAccount)throw Error("No active account");const payload={record_name:"Governor Gear Plan",data:{pieces:plans,event,inventory:{satin:Number(owned.satin)||0,threads:Number(owned.threads)||0,vision:Number(owned.vision)||0},updated_at:new Date().toISOString()}};const old=await supabase.from("account_records").select("id").eq("account_id",activeAccount.id).eq("category","governor_gear").eq("record_name",payload.record_name).maybeSingle();const res=old.data?await supabase.from("account_records").update({data:payload.data}).eq("id",old.data.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"governor_gear",...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"governor_gear"]});toast.success(ar?"تم حفظ الخطة في الحساب النشط":"Plan saved to active account");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 const labels=["Not crafted",...GOVERNOR_GEAR_NAMES];
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"حاسبة عتاد الحاكم":"Governor Gear Calculator"}</h2><p className="text-sm text-muted">{ar?"خطط لكل قطعة بشكل مستقل، واحسب المواد والقوة ونقاط الحدث للقطع الست.":"Plan all six pieces independently and calculate materials, power and event points."}</p></div>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"القطع الست":"Six-piece loadout"}</h3>
   {rows.map(slot=><div key={slot.key} className="grid gap-2 rounded-xl bg-panel2 p-3 sm:grid-cols-[1fr_1fr_1fr]">
    <div><b>{slot.name}</b><p className="text-xs text-muted">{slot.troop}</p></div>
    <Field label={ar?"المستوى الحالي":"Current tier"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-2 text-sm" value={slot.current} onChange={e=>updatePlan(slot.key,"current",e.target.value)}>{labels.map((name,i)=><option key={i} value={i}>{i===0?(ar?"غير مصنوع":"Not crafted"):name}</option>)}</select></Field>
    <Field label={ar?"المستوى المستهدف":"Target tier"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-2 text-sm" value={slot.target} onChange={e=>updatePlan(slot.key,"target",e.target.value)}>{labels.map((name,i)=><option key={i} value={i} disabled={i<slot.current}>{i===0?(ar?"غير مصنوع":"Not crafted"):name}</option>)}</select></Field>
    <p className="text-xs text-muted sm:col-span-3">{ar?"التكلفة لهذه القطعة: ":"Piece cost: "}{nf(slot.total.satin)} Satin · {nf(slot.total.threads)} Threads · {nf(slot.total.vision)} Vision · {nf(slot.total.power)} Power · {slot.stat.toFixed(2)}% {ar?"زيادة إحصائيات":"stat gain"}</p>
   </div>)}
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"المخزون المتاح (اختياري)":"Inventory (optional)"}</h3>
   <div className="grid grid-cols-3 gap-2"><Field label="Satin"><Input type="number" min="0" value={owned.satin} onChange={e=>setOwned(p=>({...p,satin:e.target.value}))}/></Field><Field label="Gilded Threads"><Input type="number" min="0" value={owned.threads} onChange={e=>setOwned(p=>({...p,threads:e.target.value}))}/></Field><Field label="Artisan's Vision"><Input type="number" min="0" value={owned.vision} onChange={e=>setOwned(p=>({...p,vision:e.target.value}))}/></Field></div>
   <div className="grid grid-cols-3 gap-2 text-xs"><p>{ar?"Satin ناقص: ":"Satin short: "}<b>{nf(Math.max(0,totals.satin-(Number(owned.satin)||0)))}</b></p><p>{ar?"Threads ناقص: ":"Threads short: "}<b>{nf(Math.max(0,totals.threads-(Number(owned.threads)||0)))}</b></p><p>{ar?"Vision ناقص: ":"Vision short: "}<b>{nf(Math.max(0,totals.vision-(Number(owned.vision)||0)))}</b></p></div>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"ملخص الترقية":"Upgrade summary"}</h3>
   <Field label={ar?"الحدث":"Event"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value as any)}><option value="hog">Hall of Governors · Day 6</option><option value="kvk">Kingdom of Power · Gear day</option><option value="sg">Strongest Governor · Gear day</option></select></Field>
   <div className="grid grid-cols-2 gap-2">{[[ar?"Satin":"Satin",totals.satin],[ar?"Gilded Threads":"Gilded Threads",totals.threads],[ar?"Artisan's Vision":"Artisan's Vision",totals.vision],[ar?"القوة المكتسبة":"Power gained",totals.power],[ar?"زيادة الإحصائيات لكل القطع":"Combined stat gain",totals.stats.toFixed(2)+"%"]].map(([label,value]:any)=><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{label}</p><b className="text-lg tabular-nums">{typeof value==="number"?nf(value):value}</b></div>)}</div>
   <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"نقاط الحدث":"Event points"}</p><b className="text-2xl tabular-nums">{nf(eventPoints)}</b><p className="text-xs text-muted">{nf(totals.score)} gear score × {nf(multiplier)}</p></div>
   <p className="text-xs text-muted">{ar?"البيانات المدمجة تغطي Green حتى Gold T2 ★★★ (26 خطوة أساسية). مراحل Red وما بعدها لها تقسيمات فرعية إضافية، وسيتم إدراجها بعد دمج جدولها الكامل والتحقق منه. مصدر التكاليف والقوة: KingshotPro، ومصدر نقاط الحدث: KingShot Toolkit.":"Bundled reference covers Green through Gold T2 ★★★ (26 base steps). Red and later tiers contain additional sub-steps and will be added after their full table is verified. Costs and power: KingshotPro; event scoring: KingShot Toolkit."}</p>
   <div className="flex justify-end"><Button variant="primary" disabled={save.isPending} onClick={()=>save.mutate()}>{ar?"حفظ الخطة للحساب النشط":"Save plan to active account"}</Button></div>
  </Card>
 </div>;
}

const TC_BASE_STEPS=[
["TC 1",0,0,0,0,0,0,0,2000],["TC 2",0,180,0,0,0,0,6,3800],["TC 3",0,805,0,0,0,0,60,6500],
["TC 4",0,1800,360,0,0,0,180,10100],["TC 5",0,7600,1500,0,0,0,600,15500],["TC 6",0,19000,3800,960,0,0,1800,23600],
["TC 7",0,69000,13000,3400,0,0,3600,35300],["TC 8",0,120000,25000,6300,0,0,9000,47000],["TC 9",0,260000,52000,13000,0,0,16200,58700],
["TC 10",0,460000,92000,23000,0,0,21600,75700],["TC 11",1300000,1300000,260000,65000,0,0,27000,92700],
["TC 12",1600000,1600000,330000,84000,0,0,32400,109700],["TC 13",2300000,2300000,470000,110000,0,0,39600,138400],
["TC 14",3100000,3100000,630000,150000,0,0,50400,167100],["TC 15",4600000,4600000,930000,230000,0,0,64800,195800],
["TC 16",5900000,5900000,1100000,290000,0,0,109680,236200],["TC 17",9300000,9300000,1800000,460000,0,0,131640,276600],
["TC 18",12000000,12000000,2500000,620000,0,0,157980,317000],["TC 19",15000000,15000000,3100000,780000,0,0,237000,374400],
["TC 20",21000000,21000000,4300000,1000000,0,0,296280,431800],["TC 21",27000000,27000000,5400000,1300000,0,0,385140,489200],
["TC 22",36000000,36000000,7200000,1800000,0,0,577740,575300],["TC 23",44000000,44000000,8900000,2200000,0,0,808800,661400],
["TC 24",60000000,60000000,12000000,3000000,0,0,1132380,747500],["TC 25",81000000,81000000,16000000,4000000,0,0,1585320,833600],
["TC 26",100000000,100000000,21000000,5200000,0,0,1823160,960100],["TC 27",140000000,140000000,29000000,7400000,0,0,2187780,1086600],
["TC 28",190000000,190000000,39000000,9900000,0,0,2515920,1213100],["TC 29",240000000,240000000,49000000,12000000,0,0,2893320,1339600],
["TC 30",300000000,300000000,60000000,15000000,0,0,3472020,1523500],
["TC 30-1",67000000,67000000,13000000,3300000,132,0,604800,1600000],["TC 30-2",67000000,67000000,13000000,3300000,132,0,604800,1600000],
["TC 30-3",67000000,67000000,13000000,3300000,132,0,604800,1700000],["TC 30-4",67000000,67000000,13000000,3300000,132,0,604800,1800000],
["TG1",67000000,67000000,13000000,3300000,132,0,604800,1810500]
];
const TC_TG_STEPS:any[]=[
["TG1-1",72000000,72000000,14000000,3600000,158,0,777600,1900000],["TG1-2",72000000,72000000,14000000,3600000,158,0,777600,1900000],
["TG1-3",72000000,72000000,14000000,3600000,158,0,777600,2000000],["TG1-4",72000000,72000000,14000000,3600000,158,0,777600,2000000],
["TG2",72000000,72000000,14000000,3600000,158,0,777600,2100000],
["TG2-1",79000000,79000000,15000000,3900000,238,0,950400,2200000],["TG2-2",79000000,79000000,15000000,3900000,238,0,950400,2200000],
["TG2-3",79000000,79000000,15000000,3900000,238,0,950400,2300000],["TG2-4",79000000,79000000,15000000,3900000,238,0,950400,2300000],
["TG3",79000000,79000000,15000000,3900000,238,0,950400,2400000],
["TG3-1",82000000,82000000,16000000,4100000,280,0,1036800,2400000],["TG3-2",82000000,82000000,16000000,4100000,280,0,1036800,2500000],
["TG3-3",82000000,82000000,16000000,4100000,280,0,1036800,2600000],["TG3-4",82000000,82000000,16000000,4100000,280,0,1036800,2600000],
["TG4",82000000,82000000,16000000,4100000,280,0,1036800,2700000],
["TG4-1",84000000,84000000,16000000,4200000,335,0,1209600,2800000],["TG4-2",84000000,84000000,16000000,4200000,335,0,1209600,2800000],
["TG4-3",84000000,84000000,16000000,4200000,335,0,1209600,2900000],["TG4-4",84000000,84000000,16000000,4200000,335,0,1209600,3000000],
["TG5",84000000,84000000,16000000,4200000,335,0,1209600,3000000],
["TG5-1",96000000,96000000,19000000,4800000,200,10,1296000,3100000],["TG5-2",96000000,96000000,19000000,4800000,200,10,1296000,3200000],
["TG5-3",96000000,96000000,19000000,4800000,200,10,1296000,3200000],["TG5-4",96000000,96000000,19000000,4800000,200,10,1296000,3300000],
["TG6",96000000,96000000,19000000,4800000,100,20,1296000,3400000],
["TG6-1",100000000,100000000,21000000,5400000,240,15,1555200,3400000],["TG6-2",100000000,100000000,21000000,5400000,240,15,1555200,3500000],
["TG6-3",100000000,100000000,21000000,5400000,240,15,1555200,3600000],["TG6-4",100000000,100000000,21000000,5400000,240,15,1555200,3600000],
["TG7",100000000,100000000,21000000,5400000,120,30,1555200,3700000],
["TG7-1",130000000,130000000,26000000,6600000,240,20,1728000,3800000],["TG7-2",130000000,130000000,26000000,6600000,240,20,1728000,3800000],
["TG7-3",130000000,130000000,26000000,6600000,240,20,1728000,3900000],["TG7-4",130000000,130000000,26000000,6600000,240,20,1728000,4000000],
["TG8",130000000,130000000,26000000,6600000,120,40,1728000,4030500]
];
const TC_UPGRADE_STEPS:any[]=[...TC_BASE_STEPS,...TC_TG_STEPS];
const fmtBuildTime=(seconds:number)=>{const n=Math.max(0,Math.floor(seconds));const d=Math.floor(n/86400),h=Math.floor(n%86400/3600),m=Math.floor(n%3600/60);return [d?d+"d":"",h?h+"h":"",m?m+"m":""].filter(Boolean).join(" ")||"0m";};
export function BuildingsUpgradeCalculatorPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const [from,setFrom]=useState("0");const [to,setTo]=useState("1");const [speed,setSpeed]=useState("0");const [reduction,setReduction]=useState("0");const [event,setEvent]=useState("hog");const [speedupMinutes,setSpeedupMinutes]=useState("0");
 const a=Math.max(0,Math.min(TC_UPGRADE_STEPS.length-1,Number(from)||0)),b=Math.max(a,Math.min(TC_UPGRADE_STEPS.length-1,Number(to)||0));
 const steps=TC_UPGRADE_STEPS.slice(a+1,b+1);const sum=(i:number)=>steps.reduce((v:number,row:any)=>v+Number(row[i]||0),0);
 const costFactor=1-Math.max(0,Math.min(100,Number(reduction)||0))/100;const timeFactor=1+Math.max(0,Number(speed)||0)/100;
 const bread=sum(1)*costFactor,wood=sum(2)*costFactor,stone=sum(3)*costFactor,iron=sum(4)*costFactor,tg=sum(5),ttg=sum(6),baseTime=sum(7),time=baseTime/timeFactor;
 const power=Math.max(0,Number(TC_UPGRADE_STEPS[b][8])-Number(TC_UPGRADE_STEPS[a][8]));
 const eventPoints=event==="hog"?power*30+tg*100000+ttg*1500000+(Number(speedupMinutes)||0)*1500:event==="hogEarly"?power*45+tg*100000+ttg*1500000+(Number(speedupMinutes)||0)*1500:event==="powerup"||event==="plancity"?power:tg*2000+ttg*30000+(Number(speedupMinutes)||0)*30;
 const nf=(v:number)=>Math.round(v).toLocaleString();
 const save=useMutation({mutationFn:async()=>{if(!activeAccount)throw Error("No active account");const payload={record_name:"Town Center Upgrade Plan",data:{current_step:a,target_step:b,construction_speed:Number(speed)||0,cost_reduction:Number(reduction)||0,event,speedup_minutes:Number(speedupMinutes)||0}};const old=await supabase.from("account_records").select("id").eq("account_id",activeAccount.id).eq("category","buildings").eq("record_name",payload.record_name).maybeSingle();const res=old.data?await supabase.from("account_records").update({data:payload.data}).eq("id",old.data.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"buildings",...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"buildings"]});toast.success(ar?"تم حفظ خطة المبنى":"Building plan saved");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"حاسبة المباني — مركز المدينة":"Buildings Calculator — Town Center"}</h2><p className="text-sm text-muted">{ar?"بدأت بمركز المدينة من المستوى 1 حتى TG8، بتكاليف ووقت وقوة كل ترقية.":"Starting with Town Center from level 1 through TG8, using per-step costs, time and power."}</p></div>
  <Card className="grid gap-3 sm:grid-cols-2">
   <Field label={ar?"المستوى الحالي":"Current level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={from} onChange={e=>{setFrom(e.target.value);if(Number(e.target.value)>Number(to))setTo(e.target.value)}}>{TC_UPGRADE_STEPS.map((r:any,i:number)=><option key={i} value={i}>{r[0]}</option>)}</select></Field>
   <Field label={ar?"المستوى المستهدف":"Target level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={to} onChange={e=>setTo(e.target.value)}>{TC_UPGRADE_STEPS.map((r:any,i:number)=><option key={i} value={i} disabled={i<a}>{r[0]}</option>)}</select></Field>
   <Field label={ar?"سرعة البناء (%)":"Construction speed bonus (%)"}><Input type="number" min="0" value={speed} onChange={e=>setSpeed(e.target.value)}/></Field>
   <Field label={ar?"تقليل تكلفة الموارد (%)":"Construction cost reduction (%)"}><Input type="number" min="0" max="100" value={reduction} onChange={e=>setReduction(e.target.value)}/></Field>
   <Field label={ar?"الحدث":"Event"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value)}><option value="hog">Hall of Governors (30 / power)</option><option value="hogEarly">Early HoG (45 / power)</option><option value="powerup">Power Up (1 / power)</option><option value="plancity">Plan Your City (1 / power)</option><option value="sg">Strongest Governor (Truegold)</option></select></Field>
   <Field label={ar?"دقائق تسريعات البناء المستخدمة":"Construction speedup minutes used"}><Input type="number" min="0" value={speedupMinutes} onChange={e=>setSpeedupMinutes(e.target.value)}/></Field>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"إجمالي الخطة":"Plan totals"}</h3>
   <div className="grid grid-cols-2 gap-2">{[[ar?"الخبز":"Bread",bread],[ar?"الخشب":"Wood",wood],[ar?"الحجر":"Stone",stone],[ar?"الحديد":"Iron",iron],[ar?"الذهب الحقيقي":"Truegold",tg],[ar?"الذهب الحقيقي المُعالج":"Tempered Truegold",ttg],[ar?"القوة المكتسبة":"Power gained",power],[ar?"وقت البناء بعد السرعة":"Adjusted build time",fmtBuildTime(time)],[ar?"نقاط الحدث":"Event points",eventPoints]].map(([label,value]:any)=><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{label}</p><b className="text-lg tabular-nums">{typeof value==="number"?nf(value):value}</b></div>)}</div>
   <p className="text-xs text-muted">{ar?"التكاليف المعروضة هي القيم الأساسية بعد تطبيق نسبة تخفيض الموارد التي أدخلتها؛ الذهب الحقيقي والذهب المعالج لا يتأثران بها. الوقت يتأثر بسرعة البناء فقط. بيانات القوة تراكمية من جدول مركز المدينة.":"Resource reduction applies only to Bread, Wood, Stone and Iron. Truegold is not reduced. Construction speed affects time only. Power is derived from the cumulative Town Center table."}</p>
   <div className="flex justify-end"><Button variant="primary" disabled={save.isPending} onClick={()=>save.mutate()}>{ar?"حفظ الخطة للحساب النشط":"Save plan to active account"}</Button></div>
  </Card>
 </div>;
}

const KINGDOM_AGE_MILESTONES=[
{from:1,to:1,title:"Generation 1 heroes",type:"heroes"},
{from:14,to:14,title:"Plains fog clears",type:"map"},
{from:37,to:50,title:"Generation 2 heroes",type:"heroes"},
{from:38,to:38,title:"Fertile Land fog clears",type:"map"},
{from:45,to:45,title:"Alliance Resource Exchange",type:"feature"},
{from:54,to:54,title:"First Castle Battle",type:"event"},
{from:55,to:60,title:"Generation 1 pets",type:"pets"},
{from:70,to:70,title:"Age of Truegold",type:"building"},
{from:75,to:80,title:"Generation 2 pets / first KvK eligibility",type:"pets-event"},
{from:100,to:120,title:"Generation 3 heroes & pets",type:"heroes-pets"},
{from:142,to:155,title:"Truegold 5",type:"building"},
{from:184,to:197,title:"Generation 4 heroes & pets",type:"heroes-pets"},
{from:212,to:225,title:"War Academy",type:"building"},
{from:268,to:295,title:"Generation 5 heroes & pets",type:"heroes-pets"},
{from:310,to:337,title:"Truegold 8",type:"building"},
{from:352,to:379,title:"Generation 6 heroes & pets",type:"heroes-pets"},
{from:436,to:463,title:"Generation 7 heroes & pets",type:"heroes-pets"},
{from:478,to:505,title:"Advanced Truegold Research",type:"research"},
{from:520,to:547,title:"Generation 8 heroes",type:"heroes"},
];
function dateAtKingdomDay(opened:string,day:number){const d=new Date(opened+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+day-1);return d.toISOString().slice(0,10)}
export function KingdomTimelinePage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const savedOpened=String(activeAccount?.metadata?.kingdom_opened_at??"");
 const [opened,setOpened]=useState(savedOpened);
 const [saving,setSaving]=useState(false);
 useEffect(()=>setOpened(savedOpened),[activeAccount?.id,savedOpened]);
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 const today=new Date().toISOString().slice(0,10);
 const valid=/^\\d{4}-\\d{2}-\\d{2}$/.test(opened)&&!Number.isNaN(Date.parse(opened+"T00:00:00Z"));
 const age=valid?Math.floor((Date.parse(today+"T00:00:00Z")-Date.parse(opened+"T00:00:00Z"))/86400000)+1:null;
 const save=async()=>{if(!valid){toast.error(ar?"أدخل تاريخ افتتاح صحيح":"Enter a valid opening date");return;}setSaving(true);const {error}=await supabase.from("player_accounts").update({metadata:{...(activeAccount.metadata??{}),kingdom_opened_at:opened}}).eq("id",activeAccount.id);setSaving(false);if(error){toast.error(error.message);return;}await qc.invalidateQueries({queryKey:["accounts"]});toast.success(ar?"تم حفظ تاريخ المملكة":"Kingdom opening date saved");};
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"الجدول الزمني للمملكة":"Kingdom Timeline"}</h2><p className="text-sm text-muted">{ar?"كل المواعيد محسوبة من يوم افتتاح المملكة المحددة في الحساب النشط":"All milestones are calculated from the opening date of the currently selected account's kingdom."}</p></div>
  <Card className="space-y-3">
   <div className="grid gap-3 sm:grid-cols-3">
    <div><p className="text-xs text-muted">{ar?"الحساب":"Account"}</p><b>{activeAccount.account_name}</b></div>
    <div><p className="text-xs text-muted">{ar?"رقم المملكة":"Kingdom"}</p><b>#{activeAccount.kingdom??"—"}</b></div>
    <div><p className="text-xs text-muted">{ar?"عمر المملكة":"Kingdom age"}</p><b>{age===null?"—":age+(ar?" يوم":" days")}</b></div>
   </div>
   <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
    <div className="min-w-0 flex-1"><Field label={ar?"تاريخ افتتاح المملكة":"Kingdom opening date"}><Input type="date" value={opened} onChange={e=>setOpened(e.target.value)}/></Field></div>
    <Button variant="primary" disabled={saving||!valid||opened===savedOpened} onClick={save}>{saving?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ التاريخ":"Save date")}</Button>
   </div>
   <p className="text-xs text-muted">{ar?"التاريخ محفوظ مع الحساب نفسه؛ عند تبديل الحساب يتغير التايم لاين تلقائيًا.":"The date is saved on this account. Switching accounts automatically switches the timeline too."}</p>
  </Card>
  {!valid?<Card><p className="text-sm text-muted">{ar?"أدخل تاريخ افتتاح المملكة لهذا الحساب لعرض المراحل والتواريخ المتوقعة.":"Enter this account kingdom's opening date to calculate milestone dates."}</p></Card>:<div className="space-y-2">
   {KINGDOM_AGE_MILESTONES.map(x=>{const fromDate=dateAtKingdomDay(opened,x.from),toDate=dateAtKingdomDay(opened,x.to);const status=age!==null&&age>x.to?"done":age!==null&&age>=x.from?"current":"upcoming";const title=ar?({"Generation 1 heroes":"أبطال الجيل الأول","Plains fog clears":"انكشاف ضباب السهول","Generation 2 heroes":"أبطال الجيل الثاني","Fertile Land fog clears":"انكشاف ضباب الأراضي الخصبة","Alliance Resource Exchange":"تبادل موارد التحالف","First Castle Battle":"أول معركة للقلعة","Generation 1 pets":"حيوانات الجيل الأول","Age of Truegold":"عصر الذهب الحقيقي","Generation 2 pets / first KvK eligibility":"حيوانات الجيل الثاني / أهلية أول KvK","Generation 3 heroes & pets":"أبطال وحيوانات الجيل الثالث","Truegold 5":"الذهب الحقيقي 5","Generation 4 heroes & pets":"أبطال وحيوانات الجيل الرابع","War Academy":"أكاديمية الحرب","Generation 5 heroes & pets":"أبطال وحيوانات الجيل الخامس","Truegold 8":"الذهب الحقيقي 8","Generation 6 heroes & pets":"أبطال وحيوانات الجيل السادس","Generation 7 heroes & pets":"أبطال وحيوانات الجيل السابع","Advanced Truegold Research":"أبحاث الذهب الحقيقي المتقدمة","Generation 8 heroes":"أبطال الجيل الثامن"} as Record<string,string>)[x.title]:x.title;return <Card key={x.title} className="flex items-center gap-3 p-3">
    <CalendarDays className="shrink-0 text-gold" size={18}/>
    <div className="min-w-0 flex-1"><b className="text-sm">{title}</b><p className="text-xs text-muted">{ar?"يوم المملكة ":"Kingdom day "}{x.from===x.to?x.from:x.from+"–"+x.to} · {fromDate===toDate?fromDate:fromDate+" → "+toDate}</p></div>
    <Badge className={status==="done"?"border-emerald-500/30 bg-emerald-500/10 text-emerald-300":status==="current"?"border-amber-500/30 bg-amber-500/10 text-amber-300":"border-line bg-panel2 text-muted"}>{status==="done"?(ar?"مكتمل":"Passed"):status==="current"?(ar?"المرحلة الحالية":"Current window"):(ar?"قادم":"Upcoming")}</Badge>
   </Card>})}
  </div>}
  <p className="text-xs text-muted">{ar?"ملاحظة: مراحل الأجيال والذهب الحقيقي وأكاديمية الحرب قد تتحرك بين مجموعات الممالك بسبب توحيد/تسريع الجداول داخل اللعبة. هذه نوافذ عمرية مرجعية وليست تأكيدًا لموعد مملكتك الفعلي.":"Note: hero generations, Truegold and War Academy can shift between kingdom groups due to in-game schedule optimizations. These are reference age windows, not a guarantee of the exact live release date for your kingdom."}</p>
 </div>;
}

export function SimpleTrackerPage({category,titleKey}:{category:string;titleKey:any}){
 const {activeAccount,language,t}=useAppContext();const qc=useQueryClient();const q=useRecords(activeAccount?.id,category);const ar=language==="ar";
 const [name,N]=useState("");const [value,V]=useState("");const [notes,NO]=useState("");
 const rows=q.data??[];
 const save=useMutation({mutationFn:async()=>{if(!name.trim())throw Error(ar?"اكتب اسم العنصر":"Enter an item name");const old=rows.find(r=>r.record_name.toLowerCase()===name.trim().toLowerCase());const payload={record_name:name.trim(),data:{...(old?.data??{}),value:value.trim(),notes:notes.trim()}};const res=old?await supabase.from("account_records").update(payload).eq("id",old.id).eq("account_id",activeAccount!.id):await supabase.from("account_records").insert({account_id:activeAccount!.id,category,...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,category]});N("");V("");NO("");toast.success(ar?"تم الحفظ":"Saved");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4"><div><h2 className="text-xl font-bold">{t(titleKey)}</h2><p className="text-sm text-muted">{ar?"سجّل بياناتك الفعلية هنا؛ كل سجل مرتبط بالحساب النشط فقط.":"Record your verified in-game values. Every entry belongs to the active account."}</p></div>
 <Card className="grid gap-3 sm:grid-cols-2"><Field label={ar?"اسم العنصر":"Item name"}><Input value={name} onChange={e=>N(e.target.value)} placeholder={ar?"مثال: مشاة / مبنى / بحث":"e.g. Infantry / Building / Research"}/></Field><Field label={ar?"المستوى أو القيمة":"Level or value"}><Input value={value} onChange={e=>V(e.target.value)} placeholder={ar?"القيمة الحالية":"Current value"}/></Field><div className="sm:col-span-2"><Field label={ar?"ملاحظات (اختياري)":"Notes (optional)"}><Input value={notes} onChange={e=>NO(e.target.value)}/></Field></div><div className="sm:col-span-2 flex justify-end"><Button variant="primary" disabled={save.isPending||!name.trim()} onClick={()=>save.mutate()}>{save.isPending?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ السجل":"Save record")}</Button></div></Card>
 {q.isLoading?<p className="text-sm text-muted">{t("loading")}</p>:rows.length?<div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{rows.map(r=><Card key={r.id}><div className="flex items-start justify-between gap-2"><b>{r.record_name}</b><Badge>{String(r.data.value??"—")}</Badge></div>{r.data.notes != null && String(r.data.notes).length > 0 && <p className="mt-2 text-xs text-muted">{String(r.data.notes)}</p>}<p className="mt-2 text-[10px] text-muted">{new Date(r.updated_at).toLocaleDateString()}</p></Card>)}</div>:<EmptyState title={ar?"لا توجد سجلات بعد":"No records yet"} detail={ar?"ابدأ بإضافة أول قيمة موثقة من اللعبة.":"Add your first verified in-game value."}/>}
 </div>;
}
