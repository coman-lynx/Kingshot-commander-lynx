import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, Swords, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Badge, Card, Dialog, EmptyState, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { HEROES } from "../lib/game-data";
import { heroSchema, optionalNumber, type HeroInput } from "../lib/validation";
import { deleteAccountRecord, listAccountRecords, saveValidatedRecord } from "../lib/record-store";
import type { AccountRecord } from "../lib/types";

type HeroDraft={hero_name:string;troop_type:string;generation:string;rarity:string;stars:string;level:string;skill_1:string;skill_2:string;skill_3:string;skill_4:string;exclusive_weapon_level:string;notes:string};
const blank:HeroDraft={hero_name:"",troop_type:"",generation:"",rarity:"",stars:"",level:"",skill_1:"",skill_2:"",skill_3:"",skill_4:"",exclusive_weapon_level:"",notes:""};
function readSkills(value:any){const v=Array.isArray(value)?value:[value?.skill_1,value?.skill_2,value?.skill_3,value?.skill_4];return v;}
function fromRecord(r?:AccountRecord):HeroDraft {
 const d=(r?.data??{}) as Partial<HeroInput>;
 return {hero_name:String(d.hero_name??r?.record_name??""),troop_type:String(d.troop_type??""),generation:d.generation?.toString()??"",rarity:String(d.rarity??""),stars:d.stars?.toString()??"",level:d.level?.toString()??"",skill_1:readSkills(d.skills)[0]?.toString()??"",skill_2:readSkills(d.skills)[1]?.toString()??"",skill_3:readSkills(d.skills)[2]?.toString()??"",skill_4:readSkills(d.skills)[3]?.toString()??"",exclusive_weapon_level:d.exclusive_weapon_level?.toString()??"",notes:String(d.notes??"")};
}
export default function HeroesPage() {
 const {activeAccount,t,language}=useAppContext();
 const qc=useQueryClient();
 const [search,setSearch]=useState("");
 const [open,setOpen]=useState(false);
 const [editing,setEditing]=useState<AccountRecord|null>(null);
 const [draft,setDraft]=useState<HeroDraft>(blank);
 const query=useQuery({
  queryKey:["records",activeAccount?.id,"heroes"],
  enabled:!!activeAccount,
  queryFn:()=>listAccountRecords(activeAccount!.id,"heroes"),
 });
 const providerQuery=useQuery({
  queryKey:["records",activeAccount?.id,"provider_heroes"],
  enabled:!!activeAccount,
  queryFn:()=>listAccountRecords(activeAccount!.id,"provider_heroes"),
 });
 const mutation=useMutation({
  mutationFn:async({id,payload}:{id?:string;payload:{record_name:string;data:Record<string,unknown>}})=>{
   await saveValidatedRecord({accountId:activeAccount!.id,category:"heroes",recordId:id,recordName:payload.record_name,data:payload.data,schema:heroSchema});
  },
  onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"heroes"]});await qc.invalidateQueries({queryKey:["dashboard-records",activeAccount?.id]});toast.success(t("heroSaved"));setOpen(false);},
  onError:e=>toast.error(e.message),
 });
 const remove=async(r:AccountRecord)=>{const message=language==="ar"?`حذف ${r.record_name}؟ سيتم حذف بيانات البطل وعتاده معًا من الحساب النشط.`:`Delete ${r.record_name}? The hero record and its gear will be removed together from the active account.`;if(!window.confirm(message))return;try{await deleteAccountRecord({accountId:activeAccount!.id,category:"heroes",recordId:r.id});}catch(e){toast.error(e instanceof Error?e.message:t("error"));return;}await Promise.all([qc.invalidateQueries({queryKey:["records",activeAccount?.id,"heroes"]}),qc.invalidateQueries({queryKey:["dashboard-records",activeAccount?.id]})]);toast.success(t("heroDeleted"));};
 const filtered=useMemo(()=>query.data?.filter(r=>(r.record_name+" "+JSON.stringify(r.data)).toLowerCase().includes(search.toLowerCase()))??[],[query.data,search]);
 const generations=useMemo(()=>Array.from(new Set(HEROES.map(h=>h.generation))).sort((a,b)=>a-b),[]);
 const importedHeroes=providerQuery.data??[];
 const generationHeroes=useMemo(()=>HEROES.filter(h=>h.generation===Number(draft.generation)),[draft.generation]);
 const start=(r?:AccountRecord)=>{setEditing(r??null);setDraft(r?fromRecord(r):blank);setOpen(true);};
 const set=(key:keyof HeroDraft,value:string)=>setDraft(p=>({...p,[key]:value}));
 const save=(e:FormEvent)=>{
  e.preventDefault();
  const skills={skill_1:optionalNumber(draft.skill_1),skill_2:optionalNumber(draft.skill_2),skill_3:optionalNumber(draft.skill_3),skill_4:optionalNumber(draft.skill_4)};
  const data={
   ...((editing?.data??{}) as Record<string,unknown>),
   hero_name:draft.hero_name.trim(),
   troop_type:draft.troop_type||null,
   generation:optionalNumber(draft.generation),
   rarity:draft.rarity.trim()||null,
   stars:optionalNumber(draft.stars),
   level:optionalNumber(draft.level),
   skills,
   exclusive_weapon_level:optionalNumber(draft.exclusive_weapon_level),
   notes:draft.notes,
  };
  if(Object.values(skills).some(Number.isNaN)||[data.generation,data.stars,data.level,data.exclusive_weapon_level].some(Number.isNaN)){toast.error(t("numericFieldHint"));return;}
  const parsed=heroSchema.safeParse(data);
  if(!parsed.success){toast.error(parsed.error.issues[0]?.message??t("error"));return;}
  mutation.mutate({id:editing?.id,payload:{record_name:parsed.data.hero_name,data:parsed.data as Record<string,unknown>}});
 };
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t("heroes")}</h2><p className="mt-1 text-sm text-muted">{activeAccount.account_name}</p></div><Button variant="primary" onClick={()=>start()}><Plus size={16}/>{t("addHero")}</Button></div>
  {importedHeroes.length>0&&<section className="space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-bold">{language==="ar"?"بيانات الأبطال المستوردة":"Imported hero data"}</h3><p className="mt-1 text-xs text-muted">{language==="ar"?"بيانات فريق دفاع الساحة؛ المزامنة الحديثة تضيف الأبطال غير المسجلين تلقائيًا وتحدّث سجلات الموجودين.":"Imported Arena defense-team data; fresh syncs automatically create missing My Heroes records and update existing ones."}</p></div><Badge>{importedHeroes.length} {language==="ar"?"أبطال":"heroes"}</Badge></div>
   <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{importedHeroes.map(record=>{
    const d=record.data as Record<string,any>;
    const gear=Array.isArray(d.gear)?d.gear:[];
    const skills=Array.isArray(d.skill_levels)?d.skill_levels:[];
    return <Card key={record.id} className="space-y-3 border border-line/80">
     <div className="flex items-start justify-between gap-2"><div><h4 className="font-bold">{record.record_name}</h4><p className="text-xs text-muted">{d.level!=null?(language==="ar"?"المستوى ":"Lv. ")+d.level:""}{d.star_label?" · "+d.star_label:""}</p></div><Badge>{d.stars??"—"} ★</Badge></div>
     <div className="grid grid-cols-3 gap-2 rounded-lg bg-panel2 p-2 text-center"><div><p className="text-[10px] text-muted">{language==="ar"?"المستوى":"Level"}</p><p className="font-bold">{d.level??"—"}</p></div><div><p className="text-[10px] text-muted">{language==="ar"?"النجوم":"Stars"}</p><p className="font-bold">{d.stars??"—"}/5</p></div><div><p className="text-[10px] text-muted">{language==="ar"?"السلاح الخاص":"Exclusive"}</p><p className="font-bold">{d.exclusive_gear_level??"—"}</p></div></div>
     {skills.length>0&&<div><p className="mb-1 text-xs font-semibold text-muted">{language==="ar"?"المهارات":"Skills"}</p><div className="flex flex-wrap gap-2">{skills.map((s:any,i:number)=><Badge key={s.id??i}>#{i+1}: {s.level??"—"}</Badge>)}</div></div>}
     {gear.length>0&&<div><p className="mb-1 text-xs font-semibold text-muted">{language==="ar"?"معدات البطل":"Hero gear"}</p><div className="space-y-1">{gear.map((g:any,i:number)=><div key={g.eid??i} className="flex items-center justify-between gap-2 rounded-lg bg-panel2/70 px-2 py-1.5 text-xs"><span className="min-w-0 truncate">{g.slot??g.name}</span><span className="shrink-0 font-semibold tabular-nums">{g.enhancement_level??g.gear_level??0} · M{g.refine_level??0}</span></div>)}</div></div>}
     {d.exclusive_gear&&<p className="text-xs text-muted">{language==="ar"?"السلاح الخاص: ":"Exclusive: "}{d.exclusive_gear.name??"—"} · Lv. {d.exclusive_gear.level??d.exclusive_gear_level??"—"}</p>}
     <p className="text-[10px] text-muted">{language==="ar"?"آخر استيراد: ":"Imported: "}{d.synced_at?new Date(d.synced_at).toLocaleString(language):"—"}</p>
    </Card>;
   })}</div>
  </section>}
  {providerQuery.isError&&<p className="text-xs text-muted">{language==="ar"?"تعذر تحميل بيانات الأبطال المستوردة.":"Could not load imported hero data."}</p>}
  <Card className="p-4"><div className="relative"><Search size={16} className="absolute start-3 top-3 text-muted"/><Input className="ps-9" placeholder={t("search")} value={search} onChange={e=>setSearch(e.target.value)}/></div></Card>
  {query.isLoading?<p className="py-10 text-center text-sm text-muted">{t("loading")}</p>:query.error?<EmptyState title={t("error")} detail={query.error.message}/>:filtered.length?<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filtered.map(r=>{
   const d=r.data as Partial<HeroInput>;
   return <Card key={r.id}>
    <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-panel2 text-gold"><Swords size={20}/></div><div><h3 className="font-bold">{r.record_name}</h3><p className="text-xs text-muted">{d.troop_type? t(d.troop_type as "infantry"|"cavalry"|"archers"):t("unknown")}{d.generation ? " · Gen " + d.generation : ""}</p></div></div><Badge>{d.stars==null?"—":String(d.stars)+" ★"}</Badge></div>
    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-panel2/70 p-3"><Stat label={t("level")} value={d.level??"—"}/><Stat label={t("rarity")} value={d.rarity??"—"}/><Stat label={t("weaponLevel")} value={d.exclusive_weapon_level??"—"}/></div>
    <div className="mt-3 flex items-center justify-between gap-2"><span className="text-[11px] text-muted">{t("updated")} {new Date(r.updated_at).toLocaleDateString(language)}</span><div className="flex gap-1"><Button size="icon" variant="ghost" onClick={()=>start(r)} aria-label={t("edit")}><Pencil size={15}/></Button><Button size="icon" variant="ghost" onClick={()=>remove(r)} aria-label={t("delete")}><Trash2 size={15}/></Button></div></div>
   </Card>;
  })}</div>:<EmptyState title={t("noHeroes")} detail={search?t("noResults"):t("noHeroes")}/>}
  <Dialog open={open} onOpenChange={setOpen} title={editing?t("edit"):t("addHero")}>
   <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
    <div className="sm:col-span-2"><Field label={t("generation")}><select required className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={draft.generation} onChange={e=>{setDraft(p=>({...p,generation:e.target.value,hero_name:""}));}}><option value="">اختر الجيل أولًا</option>{generations.map(g=><option key={g} value={g}>Generation {g}</option>)}</select></Field>
    <Field label={t("heroName")}><select required disabled={!draft.generation} className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm disabled:opacity-50" value={draft.hero_name} onChange={e=>{const h=generationHeroes.find(x=>x.name===e.target.value);setDraft(p=>({...p,hero_name:e.target.value,troop_type:h?.troop??p.troop_type,rarity:h?.rarity??p.rarity}));}}><option value="">اختر البطل</option>{generationHeroes.map(h=><option key={h.name} value={h.name}>{h.name} · {h.troop} · {h.rarity}</option>)}{editing&&draft.hero_name&&!generationHeroes.some(h=>h.name===draft.hero_name)&&<option value={draft.hero_name}>{draft.hero_name}</option>}</select></Field></div>
    <Field label={t("troopType")}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={draft.troop_type} onChange={e=>set("troop_type",e.target.value)}><option value="">—</option><option value="infantry">{t("infantry")}</option><option value="cavalry">{t("cavalry")}</option><option value="archers">{t("archers")}</option></select></Field>
    <Field label={t("rarity")}><Input value={draft.rarity} onChange={e=>set("rarity",e.target.value)} placeholder="—"/></Field>
    <Field label={t("stars")}><Input inputMode="numeric" value={draft.stars} onChange={e=>set("stars",e.target.value)} placeholder="0–5"/></Field>
    <Field label={t("level")}><Input inputMode="numeric" value={draft.level} onChange={e=>set("level",e.target.value)} placeholder="—"/></Field>
    <Field label={t("weaponLevel")}><Input inputMode="numeric" value={draft.exclusive_weapon_level} onChange={e=>set("exclusive_weapon_level",e.target.value)} placeholder="—"/></Field>
    <div className="sm:col-span-2"><p className="mb-2 text-xs font-semibold text-muted">{t("skills")} (0–5; {t("unknownBlankHint")})</p><div className="grid grid-cols-4 gap-2">{(["skill_1","skill_2","skill_3","skill_4"] as const).map((key,i)=><Field key={key} label={"#"+(i+1)}><Input inputMode="numeric" value={draft[key]} onChange={e=>set(key,e.target.value)} placeholder="—"/></Field>)}</div></div>
    <div className="sm:col-span-2"><Field label={t("notes")}><textarea className="min-h-20 w-full rounded-xl border border-line bg-[#0b1422] p-3 text-sm outline-none focus:border-gold/70" value={draft.notes} onChange={e=>set("notes",e.target.value)}/></Field></div>
    <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" onClick={()=>setOpen(false)}>{t("cancel")}</Button><Button type="submit" variant="primary" disabled={mutation.isPending}>{mutation.isPending?t("loading"):t("saveHero")}</Button></div>
   </form>
  </Dialog>
 </div>;
}
function Stat({label,value}:{label:string;value:unknown}){return <div><p className="text-[10px] text-muted">{label}</p><p className="mt-1 truncate text-sm font-bold">{String(value)}</p></div>;}