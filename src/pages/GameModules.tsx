import {useEffect,useMemo,useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {Shield,PawPrint,CalendarDays,Plus,Star,ListOrdered,ArrowUp,ArrowDown,Eye,EyeOff,X,Trash2,Save} from "lucide-react";
import {toast} from "sonner";
import {Badge,Button,Card,Dialog,EmptyState,Field,Input} from "../components/ui";
import {useAppContext} from "../lib/app-context";
import {supabase} from "../lib/supabase";
import {HEROES} from "../lib/game-data";
import BUILDING_UPGRADE_STEPS from "../data/building-upgrade-steps.json";
import HERO_BASE_STAR_STATS from "../data/hero-base-star-stats.json";
import type {AccountRecord} from "../lib/types";
const slots=["Helmet","Gloves","Chest","Boots"];
const HERO_PORTRAITS:Record<string,string>={"Amadeus":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/amadeus.webp","Helga":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/helga.webp","Jabel":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/jabel.webp","Saul":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/saul.webp","Howard":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/howard.webp","Gordon":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/gordon.webp","Chenko":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/chenko.webp","Fahd":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/fahd.webp","Quinn":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/quinn.webp","Diana":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/diana.webp","Amane":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/amane.webp","Yeonwoo":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/yeonwoo.webp","Forrest":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/forrest.webp","Seth":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/seth.webp","Edwin":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/edwin.webp","Olive":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/olive.webp","Zoe":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/zoe.webp","Hilde":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/hilde.webp","Marlin":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/marlin.webp","Eric":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/eric.webp","Petra":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/petra.webp","Jaeger":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/jaeger.webp","Alcar":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/alcar.webp","Margot":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/margot.webp","Rosa":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/rosa.webp","Long Fei":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/long-fei.webp","Thrud":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/thrud.webp","Vivian":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/vivian.webp","Triton":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/triton.webp","Sophia":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/sophia.webp","Yang":"https://raw.githubusercontent.com/g2384/Kingshot-Data/main/images/heroes/yang.webp","Charles":"https://kingshotdata.com/uploads/2026/05/charles-full-image.webp","Ava":"https://kingshotdata.com/icons/ava-portrait.png","Wee & Woo":"https://kingshotdata.com/icons/wee-woo-portrait.png","Diego":"https://kingshotdata.com/icons/diego-portrait.png","Liz":"https://kingshotdata.kr/img/heroes/Liz/img_001.webp","Luna":"https://kingshotoptimizer.com/images/heroes-art/portraits/luna.webp"};
function heroPortrait(name:string){return HERO_PORTRAITS[name]??null;}

// Infantry gear follows the in-game/account standard order; cavalry and archers keep their own slot order.
const orderedHeroSlots=(troop:string)=>troop==="infantry"?["Helmet","Chest","Gloves","Boots"]:slots;
function starStageForCard(d:any,i:number){const stage=d.star_stage==null?Math.max(0,Math.min(30,Math.round(Number(d.stars??0)*6))):Number(d.star_stage);return stage>=(i+1)*6;}
function heroExpeditionPercentages(progressionHero:any,starStage:number,weaponLevel:number,gear:any[],imbuementReference:any,troop:string){
 const starRow=progressionHero?.star_progression?.find((x:any)=>Number(x.star_index)===Math.min(31,Math.max(1,starStage+1)));
 const weaponRows=Array.isArray(progressionHero?.weapon_progression)?progressionHero.weapon_progression:[];
 const weaponRow=weaponRows.find((x:any)=>Number(x.level)===weaponLevel);
 const result={starAttack:Number(starRow?.expedition_attack??0),starDefense:Number(starRow?.expedition_defense??0),weaponHealth:Number(weaponRow?.expedition_health??0),weaponLethality:Number(weaponRow?.expedition_lethality??0),gearHealth:0,gearLethality:0,imbuementAttack:0,imbuementDefense:0,gearHealthComplete:true,gearLethalityComplete:true};
 const bySlot=new Map((Array.isArray(gear)?gear:[]).map((piece:any)=>[String(piece?.slot??"").toLowerCase(),piece]));
 for(const slot of ["Helmet","Boots","Gloves","Chest"]){
  const piece:any=bySlot.get(slot.toLowerCase());
  const level=Math.max(0,Math.min(200,Number(piece?.enhancement??0)||0));
  const mastery=Math.max(0,Math.min(20,Number(piece?.mastery??0)||0));
  const quality=level>100?"Red":inferHeroGearQuality(piece?.rarity,level,mastery);
  const value=piece?gearStats(level,mastery,quality):null;
  if(value===null){
   if(["helmet","boots"].includes(slot.toLowerCase()))result.gearLethalityComplete=false;
   else result.gearHealthComplete=false;
   continue;
  }
  if(["helmet","boots"].includes(slot.toLowerCase()))result.gearLethality+=value;
  else result.gearHealth+=value;
 }
 const troopKey=String(troop??"").toLowerCase();
 const buffs=imbuementReference?.imbuement_buffs?.[troopKey]??{};
 const levelOf=(slot:string)=>Math.max(0,Number((bySlot.get(slot.toLowerCase()) as any)?.enhancement??0)||0);
 for(const [pairKey,slots] of [["helmet_chest",["Helmet","Chest"]],["gloves_boots",["Gloves","Boots"]]] as any){
  const pairLevel=Math.min(levelOf(slots[0]),levelOf(slots[1]));
  for(const buff of (buffs[pairKey]??[])){
   if(buff.scope!=="expedition"||pairLevel<Number(buff.level))continue;
   if(String(buff.stat).toLowerCase().includes("attack"))result.imbuementAttack+=Number(buff.value_percent??0);
   if(String(buff.stat).toLowerCase().includes("defense"))result.imbuementDefense+=Number(buff.value_percent??0);
  }
 }
 return {...result,attack:result.starAttack+result.imbuementAttack,defense:result.starDefense+result.imbuementDefense,health:result.weaponHealth+result.gearHealth,lethality:result.weaponLethality+result.gearLethality};
}
// Flat Conquest gear stats at Mythic +0, sourced from KingShot Toolkit's per-slot tables.
// Red levels 101-200 do not extend this flat-stat table; their Conquest effects are handled
// separately at the documented Imbuement milestones (140 and 180).
const HERO_GEAR_CONQUEST_BASE:any={
 infantry:{Helmet:{attack:23,health:225},Boots:{attack:23,health:225},Gloves:{defense:30,health:225},Chest:{defense:30,health:225}},
 cavalry:{Helmet:{attack:30,health:150},Boots:{attack:30,health:150},Gloves:{defense:30,health:150},Chest:{defense:30,health:150}},
 archers:{Helmet:{attack:36,health:112},Boots:{attack:36,health:112},Gloves:{defense:30,health:112},Chest:{defense:30,health:112}}
};
function heroGearConquestStats(troop:string,gear:any[],imbuementReference:any){
 const totals={attack:0,defense:0,health:0};
 const bySlot=new Map((Array.isArray(gear)?gear:[]).map((piece:any)=>[String(piece?.slot??"").toLowerCase(),piece]));
 const baseBySlot=HERO_GEAR_CONQUEST_BASE[String(troop??"").toLowerCase()];
 let recordedPieces=0;
 for(const slot of ["Helmet","Gloves","Chest","Boots"]){
  const piece:any=bySlot.get(slot.toLowerCase());
  if(!piece)continue;
  const level=Number(piece.enhancement??0),mastery=Number(piece.mastery??0);
  if(!Number.isFinite(level)||!Number.isFinite(mastery)||level<0||level>200||mastery<0||mastery>20)continue;
  const quality=String(piece.rarity??"").toLowerCase();
  if(level<=100&&!(["gold","mythic","red","legendary"].includes(quality)))continue;
  const base=baseBySlot?.[slot];if(!base)continue;
  // The published level 0-100 stat rows follow the verified 14% per-level curve.
  // Red enhancement 101-200 adds milestone effects, not another flat-stat curve.
  const enhancedLevel=Math.min(100,level);
  const enhancementMultiplier=1+0.14*enhancedLevel;
  const masteryMultiplier=1+0.1*mastery;
  for(const stat of ["attack","defense","health"] as const){
   if(base[stat])totals[stat]+=Math.floor(base[stat]*enhancementMultiplier)*masteryMultiplier;
  }
  recordedPieces++;
 }
 const troopKey=String(troop??"").toLowerCase();
 const buffs=imbuementReference?.imbuement_buffs?.[troopKey]??{};
 const levelOf=(slot:string)=>Math.max(0,Number((bySlot.get(slot.toLowerCase()) as any)?.enhancement??0)||0);
 const bonus={attack:0,defense:0,health:0};
 for(const [pairKey,pairSlots] of [["helmet_chest",["Helmet","Chest"]],["gloves_boots",["Gloves","Boots"]]] as any){
  const pairLevel=Math.min(levelOf(pairSlots[0]),levelOf(pairSlots[1]));
  for(const buff of (buffs[pairKey]??[])){
   if(buff.scope!=="conquest"||pairLevel<Number(buff.level))continue;
   const stat=String(buff.stat??"").toLowerCase();
   if(stat.includes("health"))bonus.health+=Number(buff.value_percent??0);
   else if(stat.includes("attack"))bonus.attack+=Number(buff.value_percent??0);
   else if(stat.includes("defense"))bonus.defense+=Number(buff.value_percent??0);
  }
 }
 return {attack:totals.attack,defense:totals.defense,health:totals.health,bonus,recordedPieces};
}
function heroBaseStatsAtSupportedProgression(baseStatsData:any,progressionHero:any,heroName:string,starStage:number,weaponLevel:number){
 if(starStage%6!==0)return null;
 const stars=Math.max(0,Math.min(5,Math.floor(starStage/6)));
 const referenceName=String(progressionHero?.name??heroName??"");
 const baseRows=baseStatsData?.heroes?.[referenceName]??baseStatsData?.heroes?.[heroName]??[];
 const base=baseRows.find((x:any)=>Number(x.stars)===stars);
 if(!base)return null;
 const weaponRows=Array.isArray(progressionHero?.weapon_progression)?progressionHero.weapon_progression:[];
 const weapon=weaponRows.find((x:any)=>Number(x.level)===weaponLevel);
 if(weaponLevel>0&&!weapon)return null;
 return {
  attack:Number(base.attack??0)+Number(weapon?.hero_attack??0),
  defense:Number(base.defense??0)+Number(weapon?.hero_defense??0),
  health:Number(base.health??0)+Number(weapon?.hero_health??0)
 };
}
function useRecords(accountId:string|undefined,category:string){return useQuery({queryKey:["records",accountId,category],enabled:!!accountId,queryFn:async()=>{const {data,error}=await supabase.from("account_records").select("*").eq("account_id",accountId!).eq("category",category);if(error)throw error;return (data??[]) as AccountRecord[];}})}
export function HeroesManagerPage(){
 const {activeAccount,t,language}=useAppContext();const qc=useQueryClient();const q=useRecords(activeAccount?.id,"heroes");
 const heroReferenceQuery=useQuery({queryKey:["game-reference","heroes-combat"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("dataset_key,data").in("dataset_key",["heroes_progression","hero_gear_xp","hero_gear_mastery","hero_gear_imbuement"]);if(error)throw error;return Object.fromEntries((data??[]).map((row:any)=>[row.dataset_key,row.data]));},staleTime:300000});
 const heroProgression=(heroReferenceQuery.data?.heroes_progression?.heroes??[]) as any[];
 const [generation,G]=useState("");const [selectedHero,H]=useState("");const [editing,E]=useState<any>(null);const [dialogOpen,D]=useState(false);
 const [reorderOpen,RO]=useState(false);const [reorderBusy,RB]=useState(false);const [expandedHeroId,EX]=useState<string|null>(null);
 const [starStage,SS]=useState(0);const [weaponLevel,SW]=useState("0");const [gear,SG]=useState(slots.map(slot=>({slot,enhancement:"",mastery:""})));
 const records=q.data??[];const orderedRecords=useMemo(()=>records.map((record,index)=>({record,index,order:Number((record.data as any)?.display_order)})).sort((a,b)=>(Number.isFinite(a.order)?a.order:a.index)-(Number.isFinite(b.order)?b.order:b.index)).map(x=>x.record),[records]);const saved=new Map(records.map(r=>[r.record_name.toLowerCase(),r]));const ar=language==="ar";const [loadedHeroesAccount,setLoadedHeroesAccount]=useState<string|null>(null);
 useEffect(()=>{if(!activeAccount||!q.isSuccess)return;D(false);E(null);H("");G("");EX(null);RO(false);setLoadedHeroesAccount(activeAccount.id);},[activeAccount?.id,q.isSuccess]);
 const available=useMemo(()=>HEROES.filter(h=>String(h.generation)===generation&&!saved.has(h.name.toLowerCase())),[generation,records]);
 const selected=editing??HEROES.find(h=>h.name===selectedHero)??null;
 const reset=(h:any|null)=>{const d=(h?saved.get(h.name.toLowerCase())?.data:{}) as any??{};SS(d.star_stage==null?Math.max(0,Math.min(30,Math.round(Number(d.stars??0)*6))):Math.max(0,Math.min(30,Number(d.star_stage))));SW(String(Math.max(0,Math.min(10,Number(d.weapon_level??0)||0))));SG(orderedHeroSlots(h?.troop??"").map(slot=>{const x=(d.gear??[]).find((g:any)=>g.slot===slot)||{};return {...x,slot,enhancement:x.enhancement==null?"":String(x.enhancement),mastery:x.mastery==null?"":String(x.mastery)}}));};
 const openAdd=()=>{E(null);H("");G("");reset(null);D(true);};
 const openEdit=(h:any)=>{E(h);H(h.name);G(String(h.generation));reset(h);D(true);};
 const mutation=useMutation({mutationFn:async()=>{if(!selected)throw Error(ar?"اختر البطل أولًا":"Choose a hero first");if(!Number.isInteger(Number(weaponLevel))||Number(weaponLevel)<0||Number(weaponLevel)>10)throw Error(ar?"مستوى السلاح لازم يكون من 0 إلى 10.":"Weapon level must be between 0 and 10.");const old=saved.get(selected.name.toLowerCase());const payload={record_name:selected.name,data:{...(old?.data??{}),hero_name:selected.name,troop_type:selected.troop,generation:selected.generation,rarity:selected.rarity,stars:Math.floor(starStage/6),star_stage:starStage,weapon_level:Number(weaponLevel),hero_level:80,skills:{skill_1:5,skill_2:5,skill_3:5,skill_4:5},gear:gear.map(x=>({...x,enhancement:x.enhancement===""?null:Number(x.enhancement),mastery:x.mastery===""?null:Number(x.mastery)}))}};const res=old?await supabase.from("account_records").update(payload).eq("id",old.id).eq("account_id",activeAccount!.id):await supabase.from("account_records").insert({account_id:activeAccount!.id,category:"heroes",...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"heroes"]});D(false);E(null);H("");toast.success(ar?"تم حفظ البطل":"Hero saved");},onError:e=>toast.error(e.message)});
 const deleteHero=async(record:AccountRecord)=>{const message=ar?`حذف ${record.record_name}؟ سيتم حذف بيانات البطل وعتاده المرتبط به من الحساب النشط.`:`Delete ${record.record_name}? The hero and its associated gear will be removed from the active account.`;if(!window.confirm(message))return;try{const {error}=await supabase.from("account_records").delete().eq("id",record.id).eq("account_id",activeAccount!.id).eq("category","heroes");if(error)throw error;await Promise.all([qc.invalidateQueries({queryKey:["records",activeAccount?.id,"heroes"]}),qc.invalidateQueries({queryKey:["dashboard-records",activeAccount?.id]})]);EX(current=>current===record.id?null:current);toast.success(ar?"تم حذف البطل وعتاده":"Hero and gear deleted");}catch(error){toast.error(error instanceof Error?error.message:(ar?"تعذر حذف البطل":"Could not delete hero"));}};
 const moveHero=async(recordId:string,direction:-1|1)=>{
  const index=orderedRecords.findIndex(r=>r.id===recordId);const nextIndex=index+direction;
  if(index<0||nextIndex<0||nextIndex>=orderedRecords.length||!activeAccount)return;
  const next=[...orderedRecords];[next[index],next[nextIndex]]=[next[nextIndex],next[index]];RB(true);
  try{
   const results=await Promise.all(next.map((record,order)=>supabase.from("account_records").update({data:{...(record.data as any),display_order:order}}).eq("id",record.id).eq("account_id",activeAccount.id)));
   const failed=results.find(result=>result.error);if(failed?.error)throw failed.error;
   await qc.invalidateQueries({queryKey:["records",activeAccount.id,"heroes"]});
   toast.success(ar?"تم تحديث ترتيب الأبطال":"Hero order updated");
  }catch(error){toast.error(error instanceof Error?error.message:(ar?"تعذر تحديث الترتيب":"Could not update hero order"));}
  finally{RB(false);}
 };
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t("heroes")}</h2><p className="text-sm text-muted">{ar?"أبطالك في شكل أيقونات؛ افتح التفاصيل عند الحاجة.":"Your heroes as icons; open details only when needed."}</p></div><div className="flex flex-wrap gap-2">{records.length>1&&<Button onClick={()=>RO(true)}><ListOrdered size={16}/>{ar?"ترتيب الأبطال":"Arrange heroes"}</Button>}<Button variant="primary" onClick={openAdd} disabled={loadedHeroesAccount!==activeAccount?.id}><Plus size={16}/>{ar?"إضافة بطل":"Add hero"} <span className="ms-1 text-xs opacity-75">{records.length}</span></Button></div></div>
  {records.length===0?<EmptyState title={ar?"لم تضف أبطالًا بعد":"No heroes added yet"} detail={ar?"اضغط إضافة بطل، واختر الجيل ثم البطل الذي تريد متابعته.":"Select Add hero, choose a generation, then pick the hero you want to track."}/>:<div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7">{orderedRecords.map(r=>{const d=(r.data??{}) as any;const h=HEROES.find(x=>x.name.toLowerCase()===r.record_name.toLowerCase());const progressionHero=heroProgression.find((x:any)=>x.name.toLowerCase()===r.record_name.toLowerCase());const savedStage=Math.max(0,Math.min(30,Number(d.star_stage??Math.round(Number(d.stars??0)*6))));const expanded=expandedHeroId===r.id;return <Card key={r.id} className="min-w-0 p-2"><button type="button" onClick={()=>EX(expanded?null:r.id)} className="flex w-full flex-col items-center gap-2 rounded-lg p-1 text-center transition hover:bg-panel2" aria-expanded={expanded}><div className="relative h-16 w-16 overflow-hidden rounded-xl border border-line bg-panel2">{heroPortrait(r.record_name)&&<img src={heroPortrait(r.record_name)!} alt={r.record_name} loading="lazy" onError={e=>{e.currentTarget.style.display="none";e.currentTarget.nextElementSibling?.classList.remove("hidden");}} className="h-full w-full object-cover"/>}<div className={"h-full w-full place-items-center text-xl font-bold text-gold "+(heroPortrait(r.record_name)?"hidden grid":"grid")}>{r.record_name.slice(0,1)}</div></div><b className="w-full truncate text-xs">{r.record_name}</b><span className="text-[10px] text-muted">{d.generation??h?.generation??"—"} · {d.star_stage==null&&d.stars==null?"—":Math.floor(savedStage/6)+"★"}</span></button><div className="mt-1 flex gap-1"><Button size="sm" className="min-w-0 flex-1" onClick={()=>EX(expanded?null:r.id)}>{expanded?<><EyeOff size={13}/>{ar?"إخفاء التفاصيل":"Hide details"}</>:<><Eye size={13}/>{ar?"عرض التفاصيل":"View details"}</>}</Button><Button size="sm" variant="ghost" className="shrink-0 text-red-400 hover:bg-red-500/10 hover:text-red-300" onClick={()=>void deleteHero(r)} aria-label={ar?"حذف "+r.record_name:"Delete "+r.record_name} title={ar?"حذف البطل":"Delete hero"}><Trash2 size={14}/></Button></div>{expanded&&<div className="fixed inset-0 z-[100] overflow-y-auto bg-[#080f1b] px-3 pb-6 pt-[env(safe-area-inset-top)] sm:px-6"><div className="mx-auto max-w-5xl space-y-3"><div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-[#080f1b]/95 py-3 backdrop-blur"><h2 className="min-w-0 truncate text-lg font-bold">{r.record_name}</h2><Button size="sm" variant="secondary" onClick={()=>EX(null)}><X size={16}/>{ar?"إغلاق":"Close"}</Button></div><div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted">{ar?({infantry:"مشاة",cavalry:"فرسان",archers:"رماة"} as any)[d.troop_type??h?.troop]??"—":d.troop_type??h?.troop??"—"} · Gen {d.generation??h?.generation??"—"}</span><Badge>{d.star_stage==null&&d.stars==null?"—":<span className="flex items-center gap-1">{Array.from({length:5},(_,i)=><Star key={i} size={12} className={starStageForCard(d,i)?"fill-gold text-gold":"text-muted/40"}/>)} <span>{d.star_stage==null?Math.round(Number(d.stars??0)*6):Number(d.star_stage)}/30</span></span>}</Badge></div><div className="rounded-xl bg-panel2 p-3"><div className="mb-2 flex items-center gap-2 text-xs text-muted"><Shield size={14}/>{ar?"أساس البطل + السلاح الحصري + العتاد":"Hero Base + Exclusive Weapon + Gear"}</div>{(()=>{const expedition=heroExpeditionPercentages(progressionHero,savedStage,Number(d.weapon_level??0),d.gear??[],heroReferenceQuery.data?.hero_gear_imbuement,d.troop_type??h?.troop??"");const base=heroBaseStatsAtSupportedProgression(HERO_BASE_STAR_STATS,progressionHero,r.record_name,savedStage,Number(d.weapon_level??0));const gearStats=heroGearConquestStats(d.troop_type??h?.troop??"",d.gear??[],heroReferenceQuery.data?.hero_gear_imbuement);const stats=base?{attack:(base.attack+gearStats.attack)*(1+gearStats.bonus.attack/100),health:(base.health+gearStats.health)*(1+gearStats.bonus.health/100),defense:(base.defense+gearStats.defense)*(1+gearStats.bonus.defense/100)}:null;return <><div className="grid grid-cols-3 gap-2 rounded-lg bg-panel p-2"><div><p className="text-[10px] text-muted">{ar?"هجوم":"Attack"}</p><b>{stats?Math.round(stats.attack).toLocaleString():"—"}</b></div><div><p className="text-[10px] text-muted">{ar?"صحة":"Health"}</p><b>{stats?Math.round(stats.health).toLocaleString():"—"}</b></div><div><p className="text-[10px] text-muted">{ar?"دفاع الأرينا":"Arena Defense"}</p><b>{stats?Math.round(stats.defense).toLocaleString():"—"}</b></div></div>{stats&&gearStats.recordedPieces>0&&<div className="mt-2 rounded-lg bg-panel p-2"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] font-semibold text-muted">{ar?"إضافة عتاد البطل إلى الأساس":"Hero Gear added to base"}</span><span className="text-[10px] text-muted">{gearStats.recordedPieces}/4 {ar?"قطع":"pieces"}</span></div><div className="grid grid-cols-3 gap-2 text-center"><div><p className="text-[10px] text-muted">{ar?"هجوم العتاد":"Gear Attack"}</p><b>+{Math.round(gearStats.attack).toLocaleString()}</b></div><div><p className="text-[10px] text-muted">{ar?"صحة العتاد":"Gear Health"}</p><b>+{Math.round(gearStats.health).toLocaleString()}</b></div><div><p className="text-[10px] text-muted">{ar?"دفاع العتاد":"Gear Defense"}</p><b>+{Math.round(gearStats.defense).toLocaleString()}</b></div></div>{(gearStats.bonus.attack!==0||gearStats.bonus.health!==0||gearStats.bonus.defense!==0)&&<p className="mt-2 text-[10px] text-muted">{ar?"مكافآت Conquest Imbuement: ":"Conquest Imbuement bonuses: "}{[gearStats.bonus.attack!==0?(ar?"هجوم ":"Attack ")+gearStats.bonus.attack+"%":null,gearStats.bonus.health!==0?(ar?"صحة ":"Health ")+gearStats.bonus.health+"%":null,gearStats.bonus.defense!==0?(ar?"دفاع ":"Defense ")+gearStats.bonus.defense+"%":null].filter(Boolean).join(" · ")}</p>}</div>}<p className="mt-2 text-[10px] text-muted">{stats?(ar?"أساس مرجعي Lv80 + السلاح الحصري + إحصائيات العتاد المسجلة والـMastery ومكافآت Conquest للـImbuement. وتظهر مكافآت Expedition بالأسفل كنسب مستقلة للقوات.":"Lv80 reference base + exclusive weapon + recorded gear stats, Mastery and Conquest Imbuement bonuses. Expedition bonuses are shown separately below as troop percentages."):(ar?"يتطلب درجة نجوم مكتملة وبيانات مرجعية متاحة.":"Requires a completed star level and supported reference data.")}</p>{stats&&gearStats.recordedPieces<4&&<p className="mt-1 text-[10px] text-amber-300">{ar?"الحساب يشمل القطع المسجلة فقط ("+gearStats.recordedPieces+"/4).":"Only recorded gear pieces are included ("+gearStats.recordedPieces+"/4)."}</p>}<div className="mt-3 rounded-lg bg-panel p-2"><div className="mb-2 text-[10px] font-semibold text-muted">{ar?"مكافآت Expedition":"Expedition Bonuses"}</div><div className="grid grid-cols-2 gap-3"><div><p className="text-[10px] text-muted">{ar?"هجوم القوات":"Troop Attack"}</p><b>{expedition.attack.toFixed(2)}%</b></div><div><p className="text-[10px] text-muted">{ar?"دفاع القوات":"Troop Defense"}</p><b>{expedition.defense.toFixed(2)}%</b></div><div><p className="text-[10px] text-muted">{ar?"صحة القوات":"Troop Health"}</p><b>{expedition.gearHealthComplete?expedition.health.toFixed(2)+"%":"—"}</b></div><div><p className="text-[10px] text-muted">{ar?"فتك القوات":"Troop Lethality"}</p><b>{expedition.gearLethalityComplete?expedition.lethality.toFixed(2)+"%":"—"}</b></div></div>{(!expedition.gearHealthComplete||!expedition.gearLethalityComplete)&&<p className="mt-2 text-[10px] text-amber-300">{ar?"— تعني أن قطعة أو أكثر غير مسجلة أو أن ندرتها/مستواها غير مدعوم.":"— means one or more pieces are missing or unsupported."}</p>}</div></>})()}</div><div className="rounded-xl border border-line bg-panel2 p-3"><div className="mb-2 text-xs text-muted">{ar?"المهارات":"Skills"}</div><p className="text-xs">{[5,5,5,5].map((v:any,i:number)=>String(v)+(i===3?"":" / ")).join("")||"—"}</p></div><div className="rounded-xl border border-line bg-panel2 p-3"><div className="mb-2 text-xs text-muted">{ar?"العتاد":"Hero Gear"}</div><div className="grid grid-cols-2 gap-2 text-xs">{orderedHeroSlots(d.troop_type??h?.troop??"").map(s=>{const x=(d.gear??[]).find((g:any)=>g.slot===s);return <span key={s}>{ar?({Helmet:"خوذة",Gloves:"قفازات",Chest:"درع",Boots:"حذاء"} as any)[s]:s}: {x?.enhancement??"—"}{x?.mastery!=null?" / M"+x.mastery:""}</span>})}</div><div className="mt-2 border-t border-line pt-2 text-xs">{ar?"السلاح الحصري":"Exclusive weapon"}: <b>Lv. {d.weapon_level??0}/10</b></div></div><Button className="w-full" onClick={()=>openEdit(h??{name:r.record_name,generation:d.generation,troop:d.troop_type,rarity:d.rarity})}>{ar?"تعديل بيانات البطل":"Edit hero"}</Button></div></div></div>}</Card>})}</div>}
  <Dialog open={reorderOpen} onOpenChange={RO} title={ar?"ترتيب الأبطال":"Arrange heroes"}>
   <div className="space-y-3"><p className="text-xs text-muted">{ar?"استخدم الأسهم لتقديم البطل أو تأخيره في القائمة.":"Use the arrows to move heroes up or down in the list."}</p>{orderedRecords.map((r,index)=><div key={r.id} className="flex items-center gap-3 rounded-xl border border-line bg-panel2 p-2"><div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-panel">{heroPortrait(r.record_name)&&<img src={heroPortrait(r.record_name)!} alt="" className="h-full w-full object-cover" onError={e=>{e.currentTarget.style.display="none";e.currentTarget.nextElementSibling?.classList.remove("hidden");}}/>}<span className={"h-full w-full place-items-center font-bold "+(heroPortrait(r.record_name)?"hidden grid":"grid")}>{r.record_name.slice(0,1)}</span></div><b className="min-w-0 flex-1 truncate text-sm">{r.record_name}</b><div className="flex gap-1"><Button size="sm" disabled={index===0||reorderBusy} onClick={()=>moveHero(r.id,-1)}><ArrowUp size={14}/></Button><Button size="sm" disabled={index===orderedRecords.length-1||reorderBusy} onClick={()=>moveHero(r.id,1)}><ArrowDown size={14}/></Button></div></div>)}</div>
  </Dialog>
  <Dialog open={dialogOpen} onOpenChange={v=>{D(v);if(!v){E(null);H("");}}} title={editing?.name??(ar?"إضافة بطل":"Add hero")}>
   <div className="space-y-3">
    {!editing&&<><Field label={ar?"اختر جيل البطل":"Choose hero generation"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={generation} onChange={e=>{G(e.target.value);H("");}}><option value="">{ar?"اختر الجيل":"Select generation"}</option>{Array.from(new Set(HEROES.map(h=>h.generation))).sort((a,b)=>a-b).map(g=><option key={g} value={String(g)}>Generation {g}</option>)}</select></Field><Field label={ar?"اختر البطل":"Choose hero"}><select disabled={!generation} className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3 disabled:opacity-50" value={selectedHero} onChange={e=>{H(e.target.value);reset(HEROES.find(h=>h.name===e.target.value)??null);}}><option value="">{ar?"اختر البطل":"Select hero"}</option>{available.map(h=><option key={h.name} value={h.name}>{h.name} · {h.troop} · {h.rarity}</option>)}</select></Field>{generation&&available.length===0&&<p className="text-xs text-muted">{ar?"كل أبطال هذا الجيل مضافون بالفعل.":"All heroes from this generation have already been added."}</p>}</>}
    {selected&&<><div className="rounded-xl bg-panel2 p-3 text-sm"><b>{selected.name}</b><p className="text-xs text-muted">Gen {selected.generation} · {selected.troop} · {selected.rarity}</p></div><div className="space-y-2"><Field label={ar?"ترقية النجوم — كل نجمة 6 درجات":"Star ascension — 6 tiers per star"}><div className="grid grid-cols-5 gap-2">{Array.from({length:5},(_,i)=><div key={i} className="rounded-xl bg-panel2 p-2 text-center"><Star size={22} className={"mx-auto "+(starStage>i*6?"fill-gold text-gold":"text-muted/40")}/><div className="mt-2 grid grid-cols-3 gap-1">{Array.from({length:6},(_,j)=>{const stage=i*6+j+1;const costs=[[1,1,2,2,2,2],[5,5,5,5,5,15],[15,15,15,15,15,40],[40,40,40,40,40,100],[100,100,100,100,100,100]];return <button key={j} type="button" title={(ar?"الدرجة ":"Tier ")+(j+1)+" · "+costs[i][j]+" "+(ar?"شظية":"shards")} aria-label={"Star "+(i+1)+" tier "+(j+1)} onClick={()=>SS(stage)} className={"h-5 rounded-md text-[10px] font-bold "+(starStage>=stage?"bg-gold text-[#17130a]":"bg-panel3 text-muted hover:bg-gold/20")}>{j+1}</button>})}</div><p className="mt-1 text-[10px] text-muted">{i+1}★</p></div>)}</div></Field><p className="text-xs text-muted">{ar?"التقدم الحالي: ":"Current progress: "}<b>{Math.floor(starStage/6)}★ · {starStage%6}/6</b> {ar?"— اضغط على أي درجة لتحديد تقدمك.":"— tap any tier to set progress."}</p><div className="flex flex-wrap gap-2"><Button size="sm" onClick={()=>SS(0)}>{ar?"إعادة ضبط":"Reset"}</Button><Button size="sm" onClick={()=>SS(30)}>MAX ★★★★★</Button></div></div><div className="grid grid-cols-2 gap-2"><Field label={ar?"مستوى البطل":"Hero level"}><div className="flex h-11 items-center rounded-xl border border-line bg-[#0b1422] px-3 text-sm font-semibold text-gold">80 / 80 · {ar?"ثابت لكل الأبطال":"Fixed for all heroes"}</div></Field></div><Field label={ar?"مستوى سلاح البطل الحصري (0–10)":"Exclusive hero weapon level (0–10)"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={weaponLevel} onChange={e=>SW(e.target.value)}>{Array.from({length:11},(_,i)=><option key={i} value={String(i)}>Lv. {i}</option>)}</select></Field><div className="rounded-xl border border-line bg-panel2 p-3"><p className="mb-2 text-sm font-semibold">{ar?"المهارات الأربع":"Four skills"}</p><div className="grid grid-cols-2 gap-2">{[1,2,3,4].map(i=><div key={i} className="rounded-lg bg-panel px-3 py-2 text-sm">{ar?"المهارة ":"Skill "}{i} <b className="float-end text-gold">5 / 5</b></div>)}</div><p className="mt-2 text-[10px] text-muted">{ar?"كل مهارات جميع الأبطال ثابتة على المستوى 5.":"All heroes’ skills are fixed at level 5."}</p></div>{gear.map((g,i)=><div key={g.slot} className="grid grid-cols-3 gap-2"><div className="self-end pb-3 text-xs text-muted">{ar?({Helmet:"خوذة",Gloves:"قفازات",Chest:"درع",Boots:"حذاء"} as any)[g.slot]:g.slot}</div><Field label={ar?"التطوير":"Enhancement"}><Input value={g.enhancement} onChange={e=>SG(p=>p.map((x,j)=>i===j?{...x,enhancement:e.target.value}:x))}/></Field><Field label="Mastery"><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-2" value={g.mastery} onChange={e=>SG(p=>p.map((x,j)=>i===j?{...x,mastery:e.target.value}:x))}><option value="">{ar?"اختر":"Select"}</option>{Array.from({length:21},(_,level)=><option key={level} value={String(level)}>{level}</option>)}</select></Field></div>)}</>}
    <div className="flex justify-end gap-2"><Button onClick={()=>D(false)}>{t("cancel")}</Button><Button variant="primary" disabled={loadedHeroesAccount!==activeAccount?.id||!selected||mutation.isPending} onClick={()=>mutation.mutate()}>{mutation.isPending?(ar?"جارٍ الحفظ":"Saving…"):t("save")}</Button></div>
   </div>
  </Dialog>
 </div>;
}

const gearStats=(level:number,mastery:number,quality:string):number|null=>{
 const l=Number(level),m=Number(mastery),q=String(quality??"").toLowerCase();
 if(!Number.isFinite(l)||!Number.isFinite(m)||l<0||l>200||m<0||m>20)return null;
 let enhanced:number;
 // Kingshot Optimizer stat reference: formulas are quality-specific, not inferred from level.
 // Grey/Green/Blue exact stat tables are not present in the verified shared dataset.
 if(q==="purple"||q==="epic"){
  if(l>80)return null;
  enhanced=9+l*.21;
 }else if(q==="gold"||q==="mythic"){
  if(l>100)return null;
  enhanced=15+l*.35;
 }else if(q==="red"||q==="legendary"){
  if(l<=100)return null;
  enhanced=50+(l-100)*.5;
 }else return null;
 return enhanced*(1+Math.min(20,m)*.1);
};
const widgetCost=(from:number,to:number)=>Array.from({length:Math.max(0,to-from)},(_,i)=>(from+i+1)*5).reduce((a,b)=>a+b,0);
const HERO_GEAR_RARITIES=[
 {key:"Unknown",colorEn:"Unknown",colorAr:"غير محدد",en:"Set rarity",ar:"حدد الندرة",border:"border-slate-500",bg:"bg-slate-500/10",text:"text-slate-400",max:0},
 {key:"Grey",colorEn:"Grey",colorAr:"رمادي",en:"Common",ar:"عادي",border:"border-slate-300",bg:"bg-slate-100/10",text:"text-slate-200",max:20},
 {key:"Green",colorEn:"Green",colorAr:"أخضر",en:"Uncommon",ar:"غير شائع",border:"border-emerald-500",bg:"bg-emerald-500/10",text:"text-emerald-400",max:40},
 {key:"Blue",colorEn:"Blue",colorAr:"أزرق",en:"Rare",ar:"نادر",border:"border-sky-500",bg:"bg-sky-500/10",text:"text-sky-400",max:60},
 {key:"Purple",colorEn:"Purple",colorAr:"بنفسجي",en:"Epic",ar:"ملحمي",border:"border-violet-500",bg:"bg-violet-500/10",text:"text-violet-400",max:80},
 {key:"Gold",colorEn:"Gold",colorAr:"ذهبي",en:"Mythic",ar:"أسطوري",border:"border-amber-400",bg:"bg-amber-400/10",text:"text-amber-300",max:100},
 {key:"Red",colorEn:"Red",colorAr:"أحمر",en:"Legendary",ar:"أسطوري أحمر",border:"border-rose-500",bg:"bg-rose-500/10",text:"text-rose-400",max:200}
];
function inferHeroGearQuality(quality:any,level:number,_mastery:number){
 const q=String(quality??"").toLowerCase();
 const aliases:any={grey:"Grey",gray:"Grey",white:"Grey",green:"Green",blue:"Blue",purple:"Purple",epic:"Purple",gold:"Gold",mythic:"Gold",red:"Red",legendary:"Red",imbued:"Red"};
 if(aliases[q])return aliases[q];
 // Enhancement level does not identify rarity: the player must confirm older records without a saved quality.
 return Number(level)>100?"Red":"Unknown";
}
function heroGearRarity(quality:any,level:number,mastery:number,ar:boolean){
 const key=level>100?"Red":inferHeroGearQuality(quality,level,mastery);
 const tier=HERO_GEAR_RARITIES.find(x=>x.key===key)??HERO_GEAR_RARITIES[0];
 return {...tier,label:ar?tier.ar:tier.en,colorLabel:ar?tier.colorAr:tier.colorEn,full:key==="Unknown"?(ar?"ندرة غير محددة":"Rarity not set"):(ar?tier.ar+" ("+tier.colorAr+")":tier.en+" ("+tier.colorEn+")")};
}
function heroGearPieceName(troop:string|undefined,slot:string,ar:boolean){
 const names:any={
  infantry:{Helmet:"Helm",Gloves:"Gloves",Chest:"Shroud",Boots:"Greaves"},
  cavalry:{Helmet:"Armet",Gloves:"Gauntlet",Chest:"Breastplate",Boots:"Boots"},
  archers:{Helmet:"Faceplate",Gloves:"Bracers",Chest:"Leatherwear",Boots:"Riders"}
 };
 const arabic:any={Helmet:"الخوذة",Gloves:"القفازات",Chest:"الصدر",Boots:"الحذاء"};
 const english=names[troop??""]?.[slot]??slot;
 return ar?arabic[slot]+" · "+english:english;
}
const HERO_GEAR_IMAGES:any={
 infantry:{Helmet:"https://kingshotoptimizer.com/images/icons/gear-pieces/infantry-helm.png",Gloves:"https://kingshotoptimizer.com/images/icons/gear-pieces/infantry-gloves.png",Chest:"https://kingshotoptimizer.com/images/icons/gear-pieces/infantry-chest.png",Boots:"https://kingshotoptimizer.com/images/icons/gear-pieces/infantry-boots.png"},
 cavalry:{Helmet:"https://kingshotoptimizer.com/images/icons/gear-pieces/cavalry-helm.png",Gloves:"https://kingshotoptimizer.com/images/icons/gear-pieces/cavalry-gloves.png",Chest:"https://kingshotoptimizer.com/images/icons/gear-pieces/cavalry-chest.png",Boots:"https://kingshotoptimizer.com/images/icons/gear-pieces/cavalry-boots.png"},
 archers:{Helmet:"https://kingshotoptimizer.com/images/icons/gear-pieces/archer-helm.png",Gloves:"https://kingshotoptimizer.com/images/icons/gear-pieces/archer-gloves.png",Chest:"https://kingshotoptimizer.com/images/icons/gear-pieces/archer-chest.png",Boots:"https://kingshotoptimizer.com/images/icons/gear-pieces/archer-boots.png"}
};
function heroGearImage(troop:string|undefined,slot:string){
 return HERO_GEAR_IMAGES[troop??"infantry"]?.[slot]??HERO_GEAR_IMAGES.infantry[slot];
}
const GAME_EVENT_NAMES:any={hog:{en:"Hall of Governors",ar:"قاعة الحكام"},kvk:{en:"Kingdom of Power",ar:"مملكة القوة"},sg:{en:"Strongest Governor",ar:"أقوى حاكم"},brawl:{en:"Alliance Brawl",ar:"شجار التحالف"},steel_edge:{en:"Steel Edge",ar:"حدّ الفولاذ"},officer:{en:"Officer Project · Gear/Charm task",ar:"مشروع الضباط · مهمة العتاد والتمائم"},officer_type1:{en:"Officer Project · Troop/Charm type",ar:"مشروع الضباط · نسخة القوات والتمائم"},officer_type2:{en:"Officer Project · Hero/Gear type",ar:"مشروع الضباط · نسخة الأبطال والعتاد"},armament:{en:"Armament Competition",ar:"مسابقة التسليح"},hog30:{en:"Hall of Governors · 30 pts / power",ar:"قاعة الحكام · 30 نقطة لكل قوة"},hog45:{en:"Early Hall of Governors · 45 pts / power",ar:"قاعة الحكام المبكرة · 45 نقطة لكل قوة"},powerup:{en:"Power Up",ar:"زيادة القوة"},plancity:{en:"Plan Your City",ar:"خطّط لمدينتك"}};
function gameEventName(key:string,ar:boolean){return GAME_EVENT_NAMES[key]?.[ar?"ar":"en"]??key;}
function governorGearName(name:string,ar:boolean){if(!ar)return name;return name.replace(/Green/g,"أخضر").replace(/Blue/g,"أزرق").replace(/Purple/g,"بنفسجي").replace(/Gold/g,"ذهبي").replace(/Red/g,"أحمر").replace(/T(\d)/g,"فئة $1");}

const HERO_GEAR_XP_COSTS=[
0,...Array.from({length:29},(_,i)=>10+i*5),
160,170,180,190,200,210,220,230,240,250,
270,290,310,330,350,370,390,410,430,450,470,490,510,530,550,570,590,610,630,650,
680,710,740,770,800,830,860,890,920,950,990,1030,1070,1110,1150,1190,1230,1270,1310,1350,
1400,1450,1500,1550,1600,1650,1700,1750,1800,1850,1900,1950,2000,2050,2100,2150,2200,2250,2300,2350,
2400,0,
2500,2550,2600,2650,2700,2750,2800,2850,2900,2950,3000,3050,3100,3150,3200,3250,3300,3350,
0,
3450,3500,3550,3600,3650,3700,3750,3800,3850,3900,3950,4000,4050,4100,4150,4200,4250,4300,4350,
0,
4450,4500,4550,4600,4650,4700,4750,4800,4850,4900,4950,5000,5050,5100,5150,5200,5250,5300,5350,
0,
5500,5600,5700,5800,5900,6000,6100,6200,6300,6400,6500,6600,6700,6800,6900,7000,7100,7200,7300,
0,
7500,7600,7700,7800,7900,8000,8100,8200,8300,8400,8500,8600,8700,8800,8900,9000,9100,9200,9300,
0
];
export function HeroGearPlannerPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const q=useRecords(activeAccount?.id,"heroes");const records=q.data??[];const syncRecords=useRecords(activeAccount?.id,"game_sync");const syncedProfile=(syncRecords.data??[]).find(r=>r.record_name==="MightPulse Profile");const syncedProfileData=(syncedProfile?.data??{}) as any;const arenaLineup=Array.isArray(syncedProfileData.heroes)?syncedProfileData.heroes:[];
 const gearReference=useQuery({queryKey:["game-reference","hero-gear-calculator"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("dataset_key,data").in("dataset_key",["hero_gear_xp","hero_gear_mastery","hero_gear_imbuement","heroes_roster","heroes_progression"]);if(error)throw error;return Object.fromEntries((data??[]).map((row:any)=>[row.dataset_key,row.data]));}});
 const gearXPReference=gearReference.data?.hero_gear_xp;const masteryReference=gearReference.data?.hero_gear_mastery;const imbuementReference=gearReference.data?.hero_gear_imbuement;const heroRoster=(gearReference.data?.heroes_roster?.heroes??[]) as any[];const heroProgression=(gearReference.data?.heroes_progression?.heroes??[]) as any[];
 const [heroName,H]=useState("");const [slot,S]=useState("Helmet");
 const heroReferenceRecord=heroRoster.find((h:any)=>h.name.toLowerCase()===heroName.toLowerCase());const heroProgressionRecord=heroProgression.find((h:any)=>h.name.toLowerCase()===heroName.toLowerCase());
 const [enhancement,E]=useState("0");const [mastery,M]=useState("0");const [gearQuality,GQ]=useState("Unknown");
 const [targetEnhancement,TE]=useState("0");const [targetMastery,TM]=useState("0");
 const [weapon,W]=useState("0");const [targetWeapon,TW]=useState("0");const [event,setEvent]=useState<"hog"|"kvk"|"sg"|"brawl"|"steel_edge"|"armament"|"officer_type1"|"officer_type2">("hog");
 const [stats,ST]=useState({attack:"",defense:"",health:"",lethality:""});
 const ownedHeroes=records.map(r=>({record:r,hero:HEROES.find(x=>x.name.toLowerCase()===r.record_name.toLowerCase())})).filter(x=>x.hero);const hero=ownedHeroes.find(x=>x.hero?.name===heroName)?.hero;
 const record=records.find(r=>r.record_name.toLowerCase()===heroName.toLowerCase());
 const data=(record?.data??{}) as any;
 const heroSavedStage=Math.max(0,Math.min(30,Number(data.star_stage??Math.round(Number(data.stars??0)*6))));const heroCurrentStars=Math.floor(heroSavedStage/6);const heroStarBaseStats=((HERO_BASE_STAR_STATS as any).heroes?.[heroName]??[]).find((x:any)=>Number(x.stars)===heroCurrentStars);const heroWeaponRows=Array.isArray(heroProgressionRecord?.weapon_progression)?heroProgressionRecord.weapon_progression:[];const heroCurrentWeaponRow=heroWeaponRows.find((x:any)=>Number(x.level)===Number(weapon));const heroWeaponStatsSupported=Number(weapon)===0||!!heroCurrentWeaponRow;const heroCombinedKnownStats=heroStarBaseStats&&heroWeaponStatsSupported?{attack:Number(heroStarBaseStats.attack)+Number(heroCurrentWeaponRow?.hero_attack??0),defense:Number(heroStarBaseStats.defense)+Number(heroCurrentWeaponRow?.hero_defense??0),health:Number(heroStarBaseStats.health)+Number(heroCurrentWeaponRow?.hero_health??0)}:null;
 useEffect(()=>{if(!heroName&&ownedHeroes.length)H(ownedHeroes[0].hero!.name);else if(heroName&&!ownedHeroes.some(x=>x.hero?.name===heroName))H(ownedHeroes[0]?.hero?.name??"")},[heroName,records]);
 useEffect(()=>{
  if(!heroName)return;
  const d=(records.find(r=>r.record_name.toLowerCase()===heroName.toLowerCase())?.data??{}) as any;
  const g=(d.gear??[]).find((x:any)=>x.slot===slot)??{};
  E(g.enhancement==null?"0":String(g.enhancement));M(g.mastery==null?"0":String(g.mastery));GQ(inferHeroGearQuality(g.rarity,Number(g.enhancement??0),Number(g.mastery??0)));TE(String(Math.max(0,Math.min(200,Number(g.target_enhancement??g.enhancement??0)||0))));TM(String(Math.max(0,Math.min(20,Number(g.target_mastery??g.mastery??0)||0))));
  W(String(Math.max(0,Math.min(10,Number(d.weapon_level??0)||0))));TW(String(Math.max(0,Math.min(10,Number(d.target_weapon_level??d.weapon_level??0)||0))));
  ST({attack:d.stats?.attack==null?"":String(d.stats.attack),defense:d.stats?.defense==null?"":String(d.stats.defense),health:d.stats?.health==null?"":String(d.stats.health),lethality:d.stats?.lethality==null?"":String(d.stats.lethality)});
 },[heroName,slot,records,gearReference.data]);
 const save=useMutation({mutationFn:async()=>{
  if(!activeAccount||!hero)throw Error("Select a hero");
  const existing=(data.gear??[]) as any[];const nextGear=existing.filter((x:any)=>x.slot!==slot);
  nextGear.push({slot,rarity:Number(enhancement)>100?"Red":gearQuality==="Unknown"?null:gearQuality,enhancement:Number(enhancement),mastery:Number(mastery),target_enhancement:Number(targetEnhancement),target_mastery:Number(targetMastery)});
  const payload={record_name:hero.name,data:{...data,hero_name:hero.name,troop_type:hero.troop,generation:hero.generation,rarity:hero.rarity,gear:nextGear,weapon_level:Number(weapon),target_weapon_level:Number(targetWeapon),stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v===""?null:Number(v)]))}};
  const res=record?await supabase.from("account_records").update(payload).eq("id",record.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"heroes",...payload});
  if(res.error)throw res.error;
 },onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"heroes"]});toast.success(ar?"تم حفظ بيانات البطل":"Hero details saved");},onError:e=>toast.error(e.message)});
 const rarityCaps:any={Grey:20,Green:40,Blue:60,Purple:80,Gold:100,Red:200};const safeTargetEnhancement=Math.max(0,Math.min(200,Number(targetEnhancement)||0));const safeTargetMastery=Math.max(0,Math.min(20,Number(targetMastery)||0));const safeCurrentMastery=Math.max(0,Math.min(20,Number(mastery)||0));const safeCurrentWeapon=Math.max(0,Math.min(10,Number(weapon)||0));const safeTargetWeapon=Math.max(0,Math.min(10,Number(targetWeapon)||0));const requiredMastery=safeTargetEnhancement>=200?15:safeTargetEnhancement>=180?14:safeTargetEnhancement>=160?13:safeTargetEnhancement>=140?12:safeTargetEnhancement>=120?11:safeTargetEnhancement>=101?10:0;const masteryReady=safeTargetMastery>=requiredMastery;const currentEffectiveQuality=Number(enhancement)>100?"Red":gearQuality;const currentGearValid=Number.isInteger(Number(enhancement))&&enhancement.trim()!==""&&Number(enhancement)>=0&&Number(enhancement)<=200&&Number.isInteger(Number(mastery))&&mastery.trim()!==""&&Number(mastery)>=0&&Number(mastery)<=20&&Number.isInteger(Number(targetEnhancement))&&Number(targetEnhancement)>=0&&Number(targetEnhancement)<=200&&Number.isInteger(Number(targetMastery))&&Number(targetMastery)>=0&&Number(targetMastery)<=20&&Number.isInteger(Number(weapon))&&Number(weapon)>=0&&Number(weapon)<=10&&Number.isInteger(Number(targetWeapon))&&Number(targetWeapon)>=0&&Number(targetWeapon)<=10&&(Number(enhancement)>100||gearQuality==="Unknown"||Number(enhancement)<=Number(rarityCaps[gearQuality]??0));
 const currentStat=gearStats(Number(enhancement),Number(mastery),currentEffectiveQuality);const projected=gearStats(safeTargetEnhancement,safeTargetMastery,safeTargetEnhancement>100?"Red":gearQuality);
 const widgetRows=masteryReference?.widget_costs as any[]|undefined;const widgets=widgetRows?widgetRows.filter(row=>row.level>safeCurrentWeapon&&row.level<=safeTargetWeapon).reduce((sum,row)=>sum+Number(row.widgets||0),0):widgetCost(safeCurrentWeapon,safeTargetWeapon);
 const xpRows=(gearXPReference?.enhancement_xp_by_target_level as number[]|undefined)??HERO_GEAR_XP_COSTS;const enhancementXPRequired=xpRows.slice(Number(enhancement)+1,safeTargetEnhancement+1).reduce((sum,x)=>sum+x,0);
 const masteryLevels=Array.from({length:Math.max(0,safeTargetMastery-safeCurrentMastery)},(_,i)=>safeCurrentMastery+i+1);
 const masteryRows=masteryReference?.mastery_levels as any[]|undefined;const forgehammersRequired=masteryLevels.reduce((sum,level)=>sum+Number(masteryRows?.[level-1]?.forgehammers??level*10),0);
 const mythicGearForMastery=masteryLevels.reduce((sum,level)=>sum+Number(masteryRows?.[level-1]?.mythic_gear??Math.max(0,level-10)),0);
 const ascensionNeeded=Number(enhancement)<101&&safeTargetEnhancement>=101?Number(masteryReference?.ascension?.mythic_gear??2):0;
 const imbuementRows=(masteryReference?.imbuement_steps as any[]|undefined)??[{level:120,mithril:10,mythic_gear:3},{level:140,mithril:20,mythic_gear:5},{level:160,mithril:30,mythic_gear:5},{level:180,mithril:40,mythic_gear:10},{level:200,mithril:50,mythic_gear:10}];
 const imbuementIndices=imbuementRows.filter(row=>Number(enhancement)<row.level&&safeTargetEnhancement>=row.level);
 const mithrilRequired=imbuementIndices.reduce((sum,row)=>sum+Number(row.mithril||0),0);
 const mythicGearForImbuement=imbuementIndices.reduce((sum,row)=>sum+Number(row.mythic_gear||0),0);
 const HERO_GEAR_EVENT_POINTS={hog:{hammer:150000,widget:300000,mithril:1500000,xp:0},kvk:{hammer:4000,widget:8000,mithril:40000,xp:0},sg:{hammer:4000,widget:8000,mithril:40000,xp:0},brawl:{hammer:1875,widget:3750,mithril:18750,xp:0},steel_edge:{hammer:800,widget:1600,mithril:0,xp:5},armament:{hammer:800,widget:1600,mithril:8000,xp:0},officer_type1:{hammer:6000,widget:12000,mithril:60000,xp:0},officer_type2:{hammer:6000,widget:12000,mithril:0,xp:0}};const eventRates=HERO_GEAR_EVENT_POINTS[event];const eventPoints=forgehammersRequired*eventRates.hammer+widgets*eventRates.widget+mithrilRequired*eventRates.mithril+enhancementXPRequired*eventRates.xp;
 const eventPointsByEvent=Object.entries(HERO_GEAR_EVENT_POINTS).map(([key,rates]:any)=>({key,points:forgehammersRequired*rates.hammer+widgets*rates.widget+mithrilRequired*rates.mithril+enhancementXPRequired*rates.xp}));
 
 const statGain=currentStat===null||projected===null?null:projected-currentStat;
 
 const imbuementTroopKey=hero?.troop==="archers"?"archers":hero?.troop==="cavalry"?"cavalry":"infantry";
 const imbuementSlotPair=(slot==="Helmet"||slot==="Chest")?"helmet_chest":"gloves_boots";
 const imbuementBuffRows=(imbuementReference?.imbuement_buffs?.[imbuementTroopKey]?.[imbuementSlotPair] as any[]|undefined)??[];
 const upcomingImbuementBuffs=imbuementBuffRows.filter(row=>Number(enhancement)<Number(row.level)&&safeTargetEnhancement>=Number(row.level));
 const gearSummary=orderedHeroSlots(hero?.troop??"").reduce((sum:any,piece:string)=>{const savedPiece=(data.gear??[]).find((x:any)=>x.slot===piece)??{};const level=piece===slot?Number(enhancement):Number(savedPiece.enhancement??0);const masteryLevel=piece===slot?Number(mastery):Number(savedPiece.mastery??0);const value=gearStats(level,masteryLevel,piece===slot?currentEffectiveQuality:(savedPiece.rarity??"Unknown"));if(value===null){sum.unknown+=1;return sum;}if(piece==="Helmet"||piece==="Boots")sum.lethality+=value;else sum.health+=value;return sum;},{health:0,lethality:0,unknown:0});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"عتاد البطل":"Hero Gear"}</h2><p className="mt-1 text-xs text-muted">{ar?"الماستري لكل قطعة يُقرأ من refine_level ويُحفظ منفصلًا. المزامنة التلقائية تغطي عتاد أبطال دفاع الساحة الذي يرجعه MightPulse فقط.":"Mastery is read from refine_level and saved per gear piece. Automatic sync covers only the equipped gear on heroes returned in the MightPulse Arena defense lineup."}</p><p className="mt-1 text-[10px] text-muted">{ar?"أبطال في آخر ملف مزامنة: ":"Heroes in latest sync: "}{arenaLineup.length}{syncedProfileData.synced_at?" · "+new Date(syncedProfileData.synced_at).toLocaleString(ar?"ar-EG":"en-US"):""}</p></div><details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-xs font-medium">{ar?"مرجع تكلفة القطعة الواحدة حتى الماكس":"One-piece max cost reference"}</summary><p className="mt-2 text-xs text-muted">{ar?"من مستوى 0 إلى 200 وماستري 20: 574,370 XP و2,100 مطرقة و150 Mithril و90 Mythic Gear. السلاح الحصري مستوى 10 يحتاج 275 Widget إضافية. XP من 0 إلى100 =73,320، ومن101 إلى200 =501,050. مستويات الترقية 101/120/140/160/180/200 لا تستهلك XP؛ تحتاج مواد الصعود/التضمين والماستري المطلوب 10/11/12/13/14/15.":"From enhancement 0→200 and Mastery 0→20: 574,370 XP, 2,100 Forgehammers, 150 Mithril and 90 Mythic Gear. Exclusive Weapon level 10 adds 275 Widgets. XP is 73,320 from 0→100 and 501,050 from 101→200. Promotion levels 101/120/140/160/180/200 use no XP; they require ascension/imbuement materials and Mastery 10/11/12/13/14/15."}</p></details>
  <Card className="space-y-3">
   <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{ar?"اختر البطل":"Choose hero"}</p><Badge>{ownedHeroes.length}</Badge></div>
   <div className="flex flex-wrap gap-2">{ownedHeroes.map(({hero:h})=>{const portrait=heroPortrait(h!.name);const selected=heroName===h!.name;return <button key={h!.name} type="button" title={h!.name} aria-label={h!.name} aria-pressed={selected} onClick={()=>H(h!.name)} className={`h-14 w-14 overflow-hidden rounded-xl border-2 transition-all ${selected?"border-primary ring-2 ring-primary/30":"border-line hover:border-primary/60"}`}>{portrait?<img src={portrait} alt="" loading="lazy" className="h-full w-full object-cover"/>:<span className="grid h-full w-full place-items-center bg-panel2 text-lg font-bold">{h!.name.slice(0,1)}</span>}</button>})}</div>
   {hero&&<div className="flex items-center gap-3 border-t border-line pt-3"><div className="h-12 w-12 overflow-hidden rounded-xl bg-panel2">{heroPortrait(hero.name)?<img src={heroPortrait(hero.name)!} alt="" className="h-full w-full object-cover"/>:<span className="grid h-full w-full place-items-center font-bold">{hero.name.slice(0,1)}</span>}</div><div className="min-w-0"><p className="text-sm font-semibold">{ar?({infantry:"مشاة",cavalry:"فرسان",archers:"رماة"} as any)[hero.troop]:hero.troop} · Gen {hero.generation}</p><p className="text-xs text-muted">{ar?"النجوم":"Stars"}: {data.star_stage==null?(data.stars??"—"):Math.floor(Number(data.star_stage)/6)+"★ · "+(Number(data.star_stage)%6)+"/6"}</p></div></div>}
  </Card>
  <Card className="space-y-3">
   <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{ar?"القطع الأربع":"Four pieces"}</h3><Badge>4</Badge></div>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {orderedHeroSlots(hero?.troop??"").map((piece)=>{const savedPiece=(data.gear??[]).find((x:any)=>x.slot===piece)??{};const level=piece===slot?Number(enhancement):Number(savedPiece.enhancement??0);const masteryLevel=piece===slot?Number(mastery):Number(savedPiece.mastery??0);const rarity=heroGearRarity(piece===slot?gearQuality:savedPiece.rarity,level,masteryLevel,ar);return <button type="button" key={piece} onClick={()=>S(piece)} className={`rounded-xl border-2 p-3 text-left transition-all ${piece===slot?"ring-2 ring-primary ring-offset-2 ring-offset-background ":""}${rarity.border} ${rarity.bg}`}>
     <div className="flex items-center justify-between"><img src={heroGearImage(hero?.troop,piece)} alt={heroGearPieceName(hero?.troop,piece,ar)} loading="lazy" className="h-12 w-12 rounded-lg object-contain"/><span className={`text-[10px] font-semibold uppercase tracking-wide ${rarity.text}`}>{rarity.label}</span></div>
     <b className="mt-2 block text-sm">{heroGearPieceName(hero?.troop,piece,ar)}</b>
     <p className="mt-1 text-xs text-muted">+{level} · M{masteryLevel}{savedPiece.provider_gear_name?<span className="ms-1 text-[9px] font-semibold text-emerald-400" title={ar?"تمت مزامنة القطعة من MightPulse":"Piece synced from MightPulse"}>MP</span>:null}</p>
    </button>})}
   </div>
   <div className="grid gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
    <div className={`flex min-h-44 flex-col items-center justify-center rounded-2xl border-2 p-4 text-center ${heroGearRarity(safeTargetEnhancement>100?"Red":gearQuality,safeTargetEnhancement,safeTargetMastery,ar).border} ${heroGearRarity(safeTargetEnhancement>100?"Red":gearQuality,safeTargetEnhancement,safeTargetMastery,ar).bg}`}>
     <img src={heroGearImage(hero?.troop,slot)} alt={heroGearPieceName(hero?.troop,slot,ar)} loading="lazy" className="h-24 w-24 rounded-xl object-contain"/>
     <b className="mt-2">{heroGearPieceName(hero?.troop,slot,ar)}</b>
     <p className="mt-1 text-sm font-semibold">{ar?"معاينة بعد الترقية":"Upgrade preview"} · +{safeTargetEnhancement}</p>
     <p className={`text-xs font-semibold ${heroGearRarity(Number(targetEnhancement)>100?"Red":gearQuality,Number(targetEnhancement),Number(targetMastery),ar).text}`}>{heroGearRarity(Number(targetEnhancement)>100?"Red":gearQuality,Number(targetEnhancement),Number(targetMastery),ar).full} · {ar?"المستوى":"Level"} {safeTargetEnhancement} · Mastery {safeTargetMastery}</p>
    </div>
    <div className="space-y-3">
     <div className="flex items-center justify-between"><b className="text-sm">{ar?"تعديل القطعة المحددة":"Selected piece settings"}</b><Badge>{slot}</Badge></div>
     <div className="grid grid-cols-2 gap-3">
      <Field label={ar?"ندرة العتاد":"Gear rarity"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={gearQuality} onChange={e=>GQ(e.target.value)} disabled={Number(enhancement)>100}><option value="Unknown" disabled>{ar?"حدد الندرة":"Set rarity"}</option><option value="Grey">{ar?"عادي":"Common"} ({ar?"رمادي":"Grey"})</option><option value="Green">{ar?"غير شائع":"Uncommon"} ({ar?"أخضر":"Green"})</option><option value="Blue">{ar?"نادر":"Rare"} ({ar?"أزرق":"Blue"})</option><option value="Purple">{ar?"ملحمي":"Epic"} ({ar?"بنفسجي":"Purple"})</option><option value="Gold">{ar?"أسطوري":"Mythic"} ({ar?"ذهبي":"Gold"})</option><option value="Red" disabled={Number(enhancement)<=100}>{ar?"أسطوري أحمر":"Legendary"} ({ar?"أحمر":"Red"})</option></select></Field>
      <Field label={ar?"التطوير الحالي":"Current enhancement"}><Input type="number" min="0" max="200" value={enhancement} onChange={e=>E(e.target.value)}/></Field>
      <Field label="Mastery"><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-2" value={mastery} onChange={e=>M(e.target.value)}>{Array.from({length:21},(_,level)=><option key={level} value={String(level)}>{level}</option>)}</select></Field>
      <Field label={ar?"التطوير المستهدف":"Target enhancement"}><Input type="number" min="0" max="200" value={targetEnhancement} onChange={e=>TE(String(Math.max(0,Math.min(200,Number(e.target.value)||0))))}/></Field>
      <Field label={ar?"Mastery المستهدف":"Target mastery"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-2" value={targetMastery} onChange={e=>TM(e.target.value)}>{Array.from({length:21},(_,level)=><option key={level} value={String(level)}>{level}</option>)}</select></Field>
     </div>
    </div>
   </div>
   <div className="rounded-xl bg-panel2 p-3 text-sm"><div className="grid grid-cols-2 gap-2"><p>{ar?"قيمة القطعة الحالية":"Current piece stat"}: <b>{currentStat===null?"—":currentStat.toFixed(2)+"%"}</b></p><p>{ar?"بعد الترقية":"After upgrade"}: <b>{projected===null?"—":projected.toFixed(2)+"%"}</b></p></div><p className="mt-2 text-emerald-400">{ar?"الزيادة المتوقعة":"Projected gain"}: <b>{statGain===null?"—":ar?"+"+statGain.toFixed(2)+" نقطة مئوية":"+"+statGain.toFixed(2)+" percentage points"}</b></p><p className="mt-1 text-[10px] text-muted">{ar?"الزيادة هنا بالنقاط المئوية لمكافأة Expedition فقط؛ لا تُضاف إلى أرقام الهجوم أو الدفاع أو الصحة الخام للبطل.":"This is an Expedition percentage-point bonus only; it is not added to the hero’s raw Attack, Defense or Health values."}</p></div>
   {upcomingImbuementBuffs.length>0&&<div className="rounded-xl border border-line bg-panel2 p-3"><b className="text-sm">{ar?"مكافآت Imbuement التي ستفتحها":"Imbuement buffs unlocked by this upgrade"}</b><div className="mt-2 grid gap-2 sm:grid-cols-2">{upcomingImbuementBuffs.map((row:any)=><div key={row.level} className="rounded-lg bg-panel3 p-2 text-xs"><b>+{row.value_percent}% {row.stat}</b><p className="mt-1 text-muted">{ar?"المستوى ":"Level "}{row.level} · {row.scope}</p></div>)}</div></div>}
   <details className="rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"معلومات إضافية":"Additional information"}</summary><p className="mt-2 text-xs text-muted">{ar?"ندرة العتاد لا تُستنتج من المستوى. الحسابات متاحة للملحمي والميثيكي والأحمر فقط؛ باقي الندرات لا تُقدّر دون جدول معتمد. الميثيكي من 0 إلى 100، والأحمر بعد الصعود من 101 إلى 200.":"Gear rarity is not inferred from level. Calculations cover Epic, Mythic and Red only; other rarities are not estimated without validated tables. Mythic spans 0–100; Red spans 101–200 after ascension."}</p></details>
   {requiredMastery>0&&<p className={masteryReady?"text-xs text-emerald-400":"text-xs text-amber-400"}>{ar?"الـMastery المطلوبة للهدف: ":"Mastery required for target: "}{requiredMastery}{masteryReady?" ✓":ar?" — زوّد الـMastery قبل الوصول للهدف":" — raise Mastery before reaching this target"}</p>}
   <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3"><p className="text-xs text-muted">{!hero?(ar?"أضف البطل أولًا من صفحة الأبطال لتتمكن من حفظ بياناته.":"Add this hero on the Heroes page before saving."):(currentGearValid?(ar?"بيانات القطعة الحالية جاهزة للحفظ؛ هدف الترقية لا يمنع الحفظ.":"Current gear data is ready to save; upgrade targets do not block saving."):(ar?"راجع مستوى القطعة وندرتها والـMastery الحالية.":"Check the current piece level, rarity and Mastery."))}</p><Button variant="primary" disabled={save.isPending||!currentGearValid||!hero} onClick={()=>save.mutate()}>{save.isPending?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ بيانات البطل":"Save hero data")}</Button></div>
  </Card>
  <Card className="space-y-3"><h3 className="font-semibold">{ar?"ملخص العتاد":"Gear summary"}</h3><div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الصحة":"Health"}</p><b className="text-xl">{gearSummary.health.toFixed(2)}%</b></div><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الفتك":"Lethality"}</p><b className="text-xl">{gearSummary.lethality.toFixed(2)}%</b></div></div>{gearSummary.unknown>0&&<p className="text-xs text-amber-300">{ar?"قطع غير محسوبة: ":"Uncalculated pieces: "}{gearSummary.unknown}</p>}</Card>
  {hero?.rarity==="Mythic"&&<Card className="space-y-3">
   <h3 className="font-semibold">{ar?"سلاح البطل الحصري":"Hero Exclusive Weapon"}</h3>
   <div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"مستوى السلاح الحالي (0–10)":"Current weapon level (0–10)"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-2" value={weapon} onChange={e=>W(e.target.value)}>{Array.from({length:11},(_,level)=><option key={level} value={String(level)}>Lv. {level}</option>)}</select></Field><Field label={ar?"المستوى المستهدف":"Target weapon level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-2" value={targetWeapon} onChange={e=>TW(e.target.value)}>{Array.from({length:11},(_,level)=><option key={level} value={String(level)}>Lv. {level}</option>)}</select></Field></div>
   <div className="rounded-xl bg-panel2 p-3 text-sm"><p>{ar?"مكوّنات السلاح المطلوبة":"Widgets required"}: <b>{widgets}</b></p><p className="text-xs text-muted">{ar?"تكلفة السلاح من المستوى الحالي للمستهدف؛ كل بطل يستخدم Widget الخاص به.":"Cost from current to target level; each hero uses their own exclusive Widget."}</p></div>
  </Card>}
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"الموارد ونقاط الحدث":"Upgrade materials & event points"}</h3>
   <Field label={ar?"الحدث":"Event"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value as any)}>{(["hog","kvk","sg","brawl","steel_edge","armament","officer_type1","officer_type2"] as const).map(k=><option key={k} value={k}>{k==="armament"?(ar?"مسابقة العتاد · النسخة الثانية":"Armament Competition · Type 2"):gameEventName(k,ar)}</option>)}</select></Field>
   <div className="grid grid-cols-2 gap-2">
    {[[ar?"Enhancement XP المطلوبة":"Enhancement XP required",enhancementXPRequired],[ar?"Forgehammers":"Forgehammers",forgehammersRequired],[ar?"Mythic Gear للـMastery":"Mythic Gear for Mastery",mythicGearForMastery],[ar?"Mithril للـImbuement":"Mithril for Imbuement",mithrilRequired],[ar?"Mythic Gear للترقية الحمراء":"Mythic Gear for Ascension / Imbuement",ascensionNeeded+mythicGearForImbuement],[ar?"القوة الخام المكتسبة":"Raw power gained",ar?"غير متاحة":"Unavailable"]].map(([label,value]:any)=><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{label}</p><b className="text-lg tabular-nums">{typeof value==="number"?Number(value).toLocaleString():String(value)}</b></div>)}
   </div>
   <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"نقاط الحدث المختار":"Selected event points"}</p><b className="text-2xl tabular-nums">{Math.round(eventPoints).toLocaleString()}</b><p className="text-xs text-muted">{ar?"قاعة الحكام لا تحتسب Enhancement XP في جدولها الحالي. حدّ الفولاذ يحتسب 500 نقطة لكل 100 XP، مع المطارق والـWidgets.":"Current Hall of Governors scoring does not include Enhancement XP. Steel Edge awards 500 points per 100 XP, plus Forgehammers and Widgets."}</p></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{eventPointsByEvent.map(row=><div key={row.key} className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{gameEventName(row.key,ar)}</p><b className="text-lg tabular-nums">{Math.round(row.points).toLocaleString()}</b></div>)}</div>
   <details className="rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"تفاصيل الحساب والمراجع":"Calculation details & references"}</summary><p className="mt-2 text-xs text-muted">{ar?"الملخص يعرض مكافآت الصحة والفتك فقط؛ القوة الخام لبعض القطع غير متاحة ولا يتم تقديرها. التكاليف والتأثيرات مبنية على جداول مرجعية ويُفضّل مراجعة المعاينة داخل اللعبة.":"The summary shows Health and Lethality bonuses only; unavailable raw gear power is not estimated. Costs and effects use reference tables; confirm with the in-game preview."}</p></details>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"إحصائيات البطل":"Hero stats"}</h3>
   <div className="rounded-xl bg-panel2 p-3"><p className="mb-2 text-xs font-semibold text-muted">{ar?`Conquest · Lv80 / ${heroCurrentStars}★ — الأساس + السلاح الحصري`:`Conquest · Lv80 / ${heroCurrentStars}★ — Base + Exclusive Weapon`}</p><div className="grid grid-cols-3 gap-2"><div><p className="text-[10px] text-muted">{ar?"هجوم":"Attack"}</p><b>{heroCombinedKnownStats?.attack?.toLocaleString()??"—"}</b></div><div><p className="text-[10px] text-muted">{ar?"دفاع":"Defense"}</p><b>{heroCombinedKnownStats?.defense?.toLocaleString()??"—"}</b></div><div><p className="text-[10px] text-muted">{ar?"صحة":"Health"}</p><b>{heroCombinedKnownStats?.health?.toLocaleString()??"—"}</b></div></div><div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-lg bg-panel p-2"><p className="text-[10px] text-muted">{ar?"قوة البطل · Lv80 / 5★":"Hero power · Lv80 / 5★"}</p><b>{heroReferenceRecord?.base_power==null?"—":Number(heroReferenceRecord.base_power).toLocaleString()}</b></div><div className="rounded-lg bg-panel p-2"><p className="text-[10px] text-muted">{ar?"قوة السلاح عند المستوى الحالي":"Weapon power at current level"}</p><b>{heroProgressionRecord?.weapon_progression?.find((x:any)=>Number(x.level)===Number(weapon))?.power==null?"—":Number(heroProgressionRecord.weapon_progression.find((x:any)=>Number(x.level)===Number(weapon)).power).toLocaleString()}</b></div></div><p className="mt-2 text-[10px] text-muted">{ar?"دي إحصائيات الأساس عند Lv80 ودرجة النجوم المكتملة الحالية، مضافًا إليها هجوم/دفاع/صحة السلاح الحصري بالمستوى المسجل. لا تشمل العتاد أو Imbuement أو مهارات البطل، ولا تمثل إحصائيات مستوى أقل من 80.":"These are Lv80 base stats at the current completed star level, plus exclusive-weapon Hero Attack/Defense/Health at the saved weapon level. Gear, Imbuement and hero skills are excluded; this is not a lower-level stat readout."}</p></div>
   <div className="grid grid-cols-2 gap-3">{(["attack","defense","health","lethality"] as const).map(k=><Field label={ar?({attack:"الهجوم",defense:"الدفاع",health:"الصحة",lethality:"الفتك"} as any)[k]:k[0].toUpperCase()+k.slice(1)}><Input type="number" value={stats[k]} onChange={e=>ST(p=>({...p,[k]:e.target.value}))} placeholder="—"/></Field>)}</div>
   <p className="text-xs text-muted">{ar?"الحقول دي لتسجيل الأرقام الخام الظاهرة داخل اللعبة يدويًا فقط. لا نضيف إليها نسب عتاد Expedition؛ لأنها نوع مختلف من الإحصائيات.":"These fields store the raw values shown in-game for reference only. Expedition gear percentages are not added to them because they are different stat types."}</p>
  </Card>
  <div className="flex justify-end"><Button variant="primary" disabled={save.isPending||!currentGearValid||!hero} onClick={()=>save.mutate()}>{save.isPending?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ بيانات البطل":"Save hero data")}</Button></div>
 </div>;
}

const PET_AR:any={"Gray Wolf":"الذئب الرمادي","Lynx":"الوشق","Bison":"البيسون","Cheetah":"الفهد","Moose":"الموظ","Lion":"الأسد","Grizzly Bear":"الدب الرمادي","Giant Rhino":"وحيد القرن العملاق","Mighty Bison":"البيسون الضخم","Alpha Black Panther":"النمر الأسود ألفا","Great Moose":"الموظ العظيم","Regal White Lion":"الأسد الأبيض الملكي","Ironclad War Elephant":"الفيل الحربي المدرع","Ironclad War Bear":"الدب الحربي المدرع"};
const PET_IMAGE:Record<string,string>={
 "ironclad-war-bear":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fironclad-war-bear.png&w=96",
 "ironclad-war-elephant":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fironclad-war-elephant.png&w=96",
 "regal-white-lion":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fregal-white-lion.png&w=96",
 "alpha-black-panther":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Falpha-black-panther.png&w=96",
 "great-moose":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fgreat-moose.png&w=96",
 "giant-rhino":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fgiant-rhino.png&w=96",
 "mighty-bison":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fmighty-bison.png&w=96",
 "grizzly-bear":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fgrizzly-bear.png&w=96",
 "lion":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Flion.png&w=96",
 "bison":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fbison.png&w=96",
 "lynx":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Flynx.png&w=96",
 "cheetah":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fcheetah.png&w=96",
 "moose":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fmoose.png&w=96",
 "gray-wolf":"https://kingshot.net/_next/image?q=75&url=%2Fimages%2Fpets%2Fgray-wolf.png&w=96"
};
type PetMilestone={level:number;growth_manuals:number;nutrient_potions:number;promotion_medallions:number;sg_kvk_points:number;alliance_brawl_points:number};
type PetLevelFood={level:number;cumulative_food:number};
type PetCalcData={id:string;name:string;name_ar?:string;generation:number;max_level:number;skill_name?:string;skill_name_ar?:string;skill_description?:string;skill_description_ar?:string;milestones:PetMilestone[];level_food?:PetLevelFood[]};
type PetTargets=Record<string,{level:number;breakthrough:boolean}>;
type PetInventory={pet_food:number;growth_manuals:number;nutrient_potions:number;promotion_medallions:number};
const PET_ZERO:PetInventory={pet_food:0,growth_manuals:0,nutrient_potions:0,promotion_medallions:0};
const PET_MATERIAL_LABELS=(ar:boolean):[keyof PetInventory,string][]=>ar?[["pet_food","طعام الحيوانات"],["growth_manuals","أدلة النمو"],["nutrient_potions","جرعات المغذيات"],["promotion_medallions","ميداليات الترقية"]]:[["pet_food","Pet Food"],["growth_manuals","Growth Manuals"],["nutrient_potions","Nutrient Potions"],["promotion_medallions","Promotion Medallions"]];
const petFoodTotal=(p:PetCalcData,level:number)=>p.level_food?.find(x=>x.level===level)?.cumulative_food??0;
const petSkillFromStage=(level:number,breakthrough:boolean,max:number)=>Math.max(0,Math.min(max/10,Math.floor(level/10)-(level%10===0&&!breakthrough?1:0)));
const petRequirements=(p:PetCalcData,current:number,currentDone:boolean,target:number,targetDone:boolean)=>{
 const from=Math.max(1,Math.min(p.max_level,current)),to=Math.max(from,Math.min(p.max_level,target));
 const milestoneRows=p.milestones.filter(m=>m.level>=from&&m.level<=to&&(m.level>from||!currentDone)&&(m.level<to||targetDone));
 return {pet_food:Math.max(0,petFoodTotal(p,to)-petFoodTotal(p,from)),growth_manuals:milestoneRows.reduce((n,m)=>n+m.growth_manuals,0),nutrient_potions:milestoneRows.reduce((n,m)=>n+m.nutrient_potions,0),promotion_medallions:milestoneRows.reduce((n,m)=>n+m.promotion_medallions,0),sg_kvk_points:milestoneRows.reduce((n,m)=>n+m.sg_kvk_points,0),alliance_brawl_points:milestoneRows.reduce((n,m)=>n+m.alliance_brawl_points,0),milestones:milestoneRows.map(m=>m.level)};
};
const petFmt=(n:number)=>Math.round(n).toLocaleString();
export function PetsManagerPage(){
 const {activeAccount,t,language}=useAppContext();const qc=useQueryClient();const q=useRecords(activeAccount?.id,"pets");const syncRecordsQuery=useRecords(activeAccount?.id,"game_sync");
 const petPowerRecord=(syncRecordsQuery.data??[]).find(r=>r.record_name==="MightPulse Pet Power");const petPowerData=(petPowerRecord?.data??{}) as any;
 const petSyncRecord=(syncRecordsQuery.data??[]).find(r=>r.record_name==="MightPulse Pet Details");const petSyncData=(petSyncRecord?.data??{}) as any;
 const reference=useQuery({queryKey:["game-reference","pets"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("dataset_key,status,confidence,source_url,notes,data").eq("dataset_key","pets").maybeSingle();if(error)throw error;return data as any;}});
 const records=q.data??[];const saved=new Map(records.filter(r=>r.record_name!=="Pet Advancement Plan").map(r=>[r.record_name.toLowerCase(),r]));
 const planRecord=records.find(r=>r.record_name==="Pet Advancement Plan");const planData=(planRecord?.data??{}) as any;
 const petList=((reference.data?.data?.pets??[]) as PetCalcData[]).slice().sort((a,b)=>a.generation-b.generation||a.name.localeCompare(b.name));
 const [selectedPet,setSelectedPet]=useState<PetCalcData|null>(null);
 const [currentLevel,setCurrentLevel]=useState(1);const [currentBreakthrough,setCurrentBreakthrough]=useState(false);
 const [targetLevel,setTargetLevel]=useState(1);const [targetBreakthrough,setTargetBreakthrough]=useState(false);
 const [owned,setOwned]=useState(false);const [skillLevel,setSkillLevel]=useState("0");
 const [targets,setTargets]=useState<PetTargets>({});const [inventory,setInventory]=useState<PetInventory>(PET_ZERO);
 const [loadedAccount,setLoadedAccount]=useState<string|null>(null);const ar=language.startsWith("ar");
 useEffect(()=>{
  if(!activeAccount||!q.isSuccess||!reference.isSuccess)return;
  const next:PetTargets={};
  petList.forEach(p=>{
   const d=(saved.get(p.name.toLowerCase())?.data??{}) as any;
   const current=Math.max(1,Math.min(p.max_level,Number(d.level)||1));
   const old=planData.plans?.[p.id]??{};
   const level=Math.max(current,Math.min(p.max_level,Number(old.levelTarget??old.level_target??current)||current));
   next[p.id]={level,breakthrough:old.targetBreakthrough===true||old.target_breakthrough===true};
  });
  setTargets(next);setInventory({...PET_ZERO,...(planData.inventory??{})});setLoadedAccount(activeAccount.id);
 },[activeAccount?.id,q.isSuccess,reference.isSuccess,q.data]);
 const currentState=(p:PetCalcData)=>{
  const d=(saved.get(p.name.toLowerCase())?.data??{}) as any;
  const level=Math.max(1,Math.min(p.max_level,Number(d.level)||1));
  const breakthrough=level%10===0&&(d.breakthrough_completed===true||d.advanced===true);
  const isOwned=d.owned===true||d.unlocked===true;
  return {level,breakthrough,isOwned,skill:Math.max(0,Math.min(p.max_level/10,Number(d.skill_level??petSkillFromStage(level,breakthrough,p.max_level))||0))};
 };
 const planFor=(p:PetCalcData)=>targets[p.id]??{level:currentState(p).level,breakthrough:false};
 const totals=useMemo(()=>{
  return petList.reduce((sum,p)=>{
   const c=currentState(p);const target=targets[p.id]??{level:c.level,breakthrough:false};
   const r=petRequirements(p,c.level,c.breakthrough,target.level,target.breakthrough);
   sum.pet_food+=r.pet_food;sum.growth_manuals+=r.growth_manuals;sum.nutrient_potions+=r.nutrient_potions;sum.promotion_medallions+=r.promotion_medallions;sum.sg_kvk_points+=r.sg_kvk_points;sum.alliance_brawl_points+=r.alliance_brawl_points;
   return sum;
  },{...PET_ZERO,sg_kvk_points:0,alliance_brawl_points:0});
 },[petList,targets,q.data]);
 const shortage=PET_MATERIAL_LABELS(ar).map(([key,label])=>({key,label,required:totals[key],owned:Math.max(0,Number(inventory[key])||0),shortage:Math.max(0,totals[key]-Math.max(0,Number(inventory[key])||0))}));
 const planPayload=(nextTargets:PetTargets)=>({plans:Object.fromEntries(Object.entries(nextTargets).map(([id,v])=>[id,{levelTarget:v.level,targetBreakthrough:v.breakthrough}])),inventory,updated_at:new Date().toISOString(),source_url:reference.data?.source_url??null});
 const savePlan=useMutation({mutationFn:async(nextTargets:PetTargets=targets)=>{if(!activeAccount)throw Error("No active account");const payload=planPayload(nextTargets);const old=(q.data??[]).find(r=>r.record_name==="Pet Advancement Plan");const result=old?await supabase.from("account_records").update({data:payload}).eq("id",old.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"pets",record_name:"Pet Advancement Plan",data:payload});if(result.error)throw result.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"pets"]});toast.success(ar?"تم حفظ خطة ومتطلبات الحيوانات":"Pet plans and inventory saved");},onError:e=>toast.error(e.message)});
 const openPet=(p:PetCalcData)=>{
  const c=currentState(p),target=planFor(p);
  setSelectedPet(p);setCurrentLevel(c.level);setCurrentBreakthrough(c.breakthrough);setTargetLevel(Math.max(c.level,target.level));setTargetBreakthrough(target.breakthrough);setOwned(c.isOwned);setSkillLevel(String(c.skill));
 };
 const savePet=useMutation({mutationFn:async()=>{
  if(!activeAccount||!selectedPet)throw Error("Select a pet first");
  const level=Math.max(1,Math.min(selectedPet.max_level,currentLevel));
  const breakthrough=level%10===0&&currentBreakthrough;
  const derived=petSkillFromStage(level,breakthrough,selectedPet.max_level);
  const skill=Math.max(0,Math.min(selectedPet.max_level/10,Number(skillLevel)||derived));
  const old=saved.get(selectedPet.name.toLowerCase());const oldData=(old?.data??{}) as any;
  const payload={...oldData,pet_name:selectedPet.name,generation:selectedPet.generation,level,advanced:breakthrough,breakthrough_completed:breakthrough,skill_level:skill,max_level:selectedPet.max_level,skill:selectedPet.skill_name??oldData.skill,owned};
  const petResult=old?await supabase.from("account_records").update({data:payload}).eq("id",old.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"pets",record_name:selectedPet.name,data:payload});
  if(petResult.error)throw petResult.error;
  const next={...targets,[selectedPet.id]:{level:Math.max(level,Math.min(selectedPet.max_level,targetLevel)),breakthrough:targetBreakthrough}};
  const plan=planPayload(next);const planOld=(q.data??[]).find(r=>r.record_name==="Pet Advancement Plan");
  const planResult=planOld?await supabase.from("account_records").update({data:plan}).eq("id",planOld.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"pets",record_name:"Pet Advancement Plan",data:plan});
  if(planResult.error)throw planResult.error;
  return next;
 },onSuccess:async next=>{setTargets(next);await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"pets"]});setSelectedPet(null);toast.success(ar?"تم حفظ الحيوان وخطة تطويره":"Pet progress and plan saved");},onError:e=>toast.error(e.message)});
 const openCurrentLevelChange=(value:number)=>{setCurrentLevel(value);if(value%10!==0)setCurrentBreakthrough(false);setSkillLevel(String(petSkillFromStage(value,value%10===0&&currentBreakthrough,selectedPet?.max_level??100)));if(value>targetLevel){setTargetLevel(value);setTargetBreakthrough(false);}};
 const targetRequirements=selectedPet?petRequirements(selectedPet,currentLevel,currentBreakthrough,targetLevel,targetBreakthrough):null;
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{t("pets")}</h2><p className="text-sm text-muted">{ar?"اضغط على صورة الحيوان لفتح مستواه وتطويره وحساب مواده.":"Tap a pet portrait to manage its level, breakthroughs and upgrade costs."}</p></div><Badge>{petList.length||14} {ar?"حيوان":"pets"}</Badge></div>
  <Card className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><div><b>{ar?"مزامنة بيانات الحيوانات":"Automatic pet details sync"}</b><p className="mt-1 text-xs text-muted">{ar?"المستويات والمهارات تتحدث تلقائيًا فقط عندما يوفّر مصدر المزامنة بيانات الحيوانات الفردية. MightPulse يوفر حاليًا قوة الحيوانات والترتيب فقط.":"Individual levels sync only when the provider supplies them. MightPulse currently exposes aggregate Pet Power and ranking only."}</p></div><Badge>{petSyncData.status==="synced"?(ar?"تمت المزامنة":"Synced"):(ar?"بيانات فردية غير متاحة":"Individual data unavailable")}</Badge></div>{petSyncData.pet_sync?.status==="synced"&&<p className="text-xs text-muted">{ar?"حيوانات تم تحديثها: ":"Pets updated: "}{petSyncData.updated}</p>}</Card>
  <Card className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><div><b>{ar?"قوة الحيوانات — ترتيب المملكة":"Pet Power — Kingdom ranking"}</b><p className="mt-1 text-xs text-muted">{ar?"قوة وترتيب إجماليان، وليسا مستويات الحيوانات الفردية.":"Aggregate power and ranking, not individual pet levels."}</p></div><Badge>{petPowerData.status==="ranked"?(ar?"ضمن الترتيب":"Ranked"):petPowerData.status==="not_in_top_100"?(ar?"خارج أول 100":"Outside top 100"):(ar?"غير متاح":"Unavailable")}</Badge></div>{petPowerData.status==="ranked"?<div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-panel2 p-3"><p className="text-xs text-muted">{ar?"قوة الحيوانات":"Pet Power"}</p><p className="mt-1 text-lg font-bold tabular-nums">{Number(petPowerData.score??0).toLocaleString()}</p></div><div className="rounded-lg bg-panel2 p-3"><p className="text-xs text-muted">{ar?"ترتيب المملكة":"Kingdom rank"}</p><p className="mt-1 text-lg font-bold tabular-nums">#{petPowerData.rank??"—"}</p></div></div>:<p className="text-xs text-muted">{ar?"اعمل مزامنة للحساب لقراءة ترتيب Pet Power عند توفره.":"Sync the account to retrieve Pet Power ranking when available."}</p>}</Card>
  {reference.isLoading?<Card>{ar?"جارٍ تحميل بيانات الحاسبة…":"Loading pet calculator data…"}</Card>:reference.error?<Card className="text-sm text-red-400">{(reference.error as Error).message}</Card>:petList.length===0?<Card>{ar?"بيانات الحيوانات غير متاحة حاليًا.":"Pet reference data is unavailable."}</Card>:<>
   <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7">{petList.map(p=>{const c=currentState(p),target=planFor(p),pct=Math.round(c.level/p.max_level*100);return <Card key={p.id} className="min-w-0 p-2"><button type="button" onClick={()=>openPet(p)} className="flex w-full flex-col items-center gap-2 rounded-xl p-1 text-center transition hover:bg-panel2" aria-label={ar?(p.name_ar??p.name):p.name}>
    <div className="relative h-[76px] w-[76px] overflow-hidden rounded-2xl border border-line bg-panel2"><div className="grid h-full w-full place-items-center text-gold"><PawPrint size={30}/></div>{PET_IMAGE[p.id]&&<img src={PET_IMAGE[p.id]} alt={p.name} loading="lazy" className="absolute inset-0 h-full w-full object-contain" onError={e=>{e.currentTarget.style.display="none";}}/>}<span className="absolute -right-0.5 -top-0.5 rounded-bl-lg rounded-tr-xl bg-black/85 px-1.5 py-0.5 text-[10px] font-bold text-white">{c.level}/{p.max_level}</span>{c.breakthrough&&<span className="absolute bottom-1 left-1 rounded-md bg-emerald-500 px-1 text-[9px] font-bold text-white">✓</span>}</div>
    <div className="w-full truncate text-xs font-semibold">{ar?(p.name_ar??PET_AR[p.name]??p.name):p.name}</div><div className="text-[10px] text-muted">Gen {p.generation} · {c.skill}/{p.max_level/10}</div><div className="h-1.5 w-full overflow-hidden rounded-full bg-panel2"><div className="h-full rounded-full bg-gold" style={{width:pct+"%"}}/></div><div className="flex w-full justify-between gap-1 text-[9px] text-muted"><span>{c.isOwned?(ar?"مملوك":"Owned"):(ar?"غير مملوك":"Not owned")}</span><span>{target.level>c.level||target.breakthrough?(ar?"هدف محدد":"Goal set"):""}</span></div>
   </button></Card>})}</div>
   <Card className="space-y-3"><div className="flex items-center justify-between gap-2"><b>{ar?"إجمالي خطة التطوير":"Combined advancement plan"}</b><Badge>{petList.filter(p=>{const c=currentState(p),g=planFor(p);return g.level>c.level||g.breakthrough&&!c.breakthrough;}).length} {ar?"أهداف نشطة":"active goals"}</Badge></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{PET_MATERIAL_LABELS(ar).map(([key,label])=><div key={key} className="rounded-xl bg-panel2 p-3"><div className="text-xs text-muted">{label}</div><div className="mt-1 text-xl font-bold tabular-nums">{petFmt(totals[key])}</div></div>)}</div><div className="grid grid-cols-2 gap-2"><div className="rounded-xl border border-line p-3"><div className="text-xs text-muted">{ar?"نقاط أقوى حاكم / KvK":"Strongest Governor / KvK points"}</div><b className="text-lg">{petFmt(totals.sg_kvk_points)}</b></div><div className="rounded-xl border border-line p-3"><div className="text-xs text-muted">{ar?"نقاط شجار التحالف":"Alliance Brawl points"}</div><b className="text-lg">{petFmt(totals.alliance_brawl_points)}</b></div></div>
    <div className="border-t border-line pt-3"><b className="text-sm">{ar?"مخزونك الحالي":"Your current inventory"}</b><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{PET_MATERIAL_LABELS(ar).map(([key,label])=><Field key={key} label={label}><Input type="number" min="0" value={String(inventory[key])} onChange={e=>setInventory(s=>({...s,[key]:Math.max(0,Number(e.target.value)||0)}))}/></Field>)}</div></div>
    <div className="space-y-2"><b className="text-sm">{ar?"المطلوب بعد خصم المخزون":"Remaining after inventory"}</b>{shortage.map(x=><div key={x.key} className="flex justify-between text-sm"><span className="text-muted">{x.label}</span><b className={x.shortage>0?"text-amber-300":"text-emerald-400"}>{petFmt(x.shortage)}</b></div>)}</div>
    <div className="flex justify-end"><Button variant="primary" disabled={savePlan.isPending||loadedAccount!==activeAccount.id} onClick={()=>savePlan.mutate(targets)}><Save size={15}/>{ar?"حفظ الخطة والمخزون":"Save plan & inventory"}</Button></div>
   </Card>
   <div className="text-[10px] leading-5 text-muted">{ar?"مصادر تكاليف التطوير: KingShot Toolkit وKingshot Optimizer. التكاليف تشمل طعام كل مستوى ومواد الاختراق عند 10، 20، 30…؛ لا تشمل نتائج Refinement العشوائية. راجع شاشة التطوير داخل اللعبة قبل الإنفاق الكبير.":"Upgrade costs use KingShot Toolkit and Kingshot Optimizer references. Totals include per-level Pet Food and breakthrough materials at 10, 20, 30…; random Refinement outcomes are excluded. Spot-check in-game before large spends."} · <a className="text-gold underline" href="https://ks-toolkit.com/data/pets/" target="_blank" rel="noreferrer">KingShot Toolkit</a> · <a className="text-gold underline" href="https://kingshotoptimizer.com/database/pets/" target="_blank" rel="noreferrer">Kingshot Optimizer</a> · <a className="text-gold underline" href="https://kingshot.net/pet-calculator" target="_blank" rel="noreferrer">Pet portraits: Kingshot.net</a></div>
  </>}
  <Dialog open={!!selectedPet} onOpenChange={v=>!v&&setSelectedPet(null)} title={selectedPet?(ar?(selectedPet.name_ar??PET_AR[selectedPet.name]??selectedPet.name):selectedPet.name):""}>
   {selectedPet&&targetRequirements&&<div className="max-h-[75vh] space-y-4 overflow-y-auto pe-1">
    <div className="flex items-center gap-3"><img src={PET_IMAGE[selectedPet.id]} alt={selectedPet.name} className="h-20 w-20 rounded-2xl border border-line bg-panel2 object-contain"/><div><Badge>Gen {selectedPet.generation} · Max {selectedPet.max_level}</Badge><p className="mt-1 font-semibold">{ar?(selectedPet.skill_name_ar??"المهارة الخاصة"):(selectedPet.skill_name??"Signature skill")}</p><p className="text-xs leading-5 text-muted">{ar?(selectedPet.skill_description_ar??""):(selectedPet.skill_description??"")}</p></div></div>
    <label className="flex items-center gap-2 rounded-xl bg-panel2 p-3 text-sm"><input type="checkbox" checked={owned} onChange={e=>setOwned(e.target.checked)}/>{ar?"الحيوان مملوك عندي":"I own this pet"}</label>
    <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2 rounded-xl border border-line p-3"><b className="text-sm">{ar?"تقدمك الحالي":"Current progress"}</b><Field label={ar?"المستوى الحالي":"Current level"}><select className="h-10 w-full rounded-xl border border-line bg-panel px-3" value={currentLevel} onChange={e=>openCurrentLevelChange(Number(e.target.value))}>{Array.from({length:selectedPet.max_level},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}</option>)}</select></Field>{currentLevel%10===0&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={currentBreakthrough} onChange={e=>{setCurrentBreakthrough(e.target.checked);setSkillLevel(String(petSkillFromStage(currentLevel,e.target.checked,selectedPet.max_level)));}}/>{ar?"تم الاختراق عند هذا المستوى":"Breakthrough completed at this level"}</label>}<p className="text-xs text-muted">{ar?"مستوى المهارة الحالي: ":"Current skill level: "}<b>{petSkillFromStage(currentLevel,currentBreakthrough,selectedPet.max_level)}</b></p></div>
    <div className="space-y-2 rounded-xl border border-line p-3"><b className="text-sm">{ar?"الهدف":"Target"}</b><Field label={ar?"المستوى المستهدف":"Target level"}><select className="h-10 w-full rounded-xl border border-line bg-panel px-3" value={targetLevel} onChange={e=>{const n=Math.max(currentLevel,Number(e.target.value));setTargetLevel(n);if(n%10!==0)setTargetBreakthrough(false);}}>{Array.from({length:selectedPet.max_level-currentLevel+1},(_,i)=>currentLevel+i).map(n=><option key={n} value={n}>{n}</option>)}</select></Field>{targetLevel%10===0&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={targetBreakthrough} onChange={e=>setTargetBreakthrough(e.target.checked)}/>{ar?"احسب اختراق المستوى المستهدف":"Include target-level breakthrough"}</label>}<p className="text-xs text-muted">{ar?"مستوى المهارة بعد التطوير: ":"Skill level after upgrade: "}<b>{petSkillFromStage(targetLevel,targetBreakthrough,selectedPet.max_level)}</b></p></div></div>
    <div className="rounded-xl bg-panel2 p-3"><b className="text-sm">{ar?"المتطلبات لهذا الحيوان":"This pet's requirements"}</b><div className="mt-2 grid grid-cols-2 gap-2">{PET_MATERIAL_LABELS(ar).map(([key,label])=><div key={key}><div className="text-[10px] text-muted">{label}</div><b>{petFmt(targetRequirements[key])}</b></div>)}</div><div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-2 text-xs"><div>{ar?"نقاط أقوى حاكم / KvK: ":"SG / KvK points: "}<b>{petFmt(targetRequirements.sg_kvk_points)}</b></div><div>{ar?"نقاط شجار التحالف: ":"Alliance Brawl: "}<b>{petFmt(targetRequirements.alliance_brawl_points)}</b></div></div><p className="mt-2 text-[10px] text-muted">{ar?"الاختراقات التي ستُحتسب: ":"Breakthroughs counted: "}{targetRequirements.milestones.length?targetRequirements.milestones.join(" · "):(ar?"لا يوجد":"None")}</p></div>
    <div className="flex justify-end gap-2"><Button onClick={()=>setSelectedPet(null)}>{t("cancel")}</Button><Button variant="primary" disabled={savePet.isPending||loadedAccount!==activeAccount.id} onClick={()=>savePet.mutate()}><Save size={15}/>{ar?"حفظ التقدم والهدف":"Save progress & goal"}</Button></div>
   </div>}
  </Dialog>
 </div>;
}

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
const TROOP_EVENT_POINTS={hog:[90,120,180,265,385,595,830,1130,1485,1960,2440],kvk:[3,4,5,8,12,18,25,35,45,60,75],sg:[1,2,3,5,7,11,16,23,30,39,49],brawl:[1,1,2,3,4,7,10,14,18,24,30],officer:[1,2,3,4,6,9,12,17,22,30,37]};
const TROOP_POWER=[3,4,6,9,13,20,28,38,50,66,null];
export function TroopTrainingCalculatorPage(){
 const {activeAccount,language}=useAppContext();const ar=language==="ar";const troopReference=useQuery({queryKey:["game-reference","troops"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("data,status,confidence").eq("dataset_key","troops").maybeSingle();if(error)throw error;return data as any;}});const researchProgress=useQuery({queryKey:["records",activeAccount?.id,"research"],enabled:!!activeAccount,queryFn:async()=>{const {data,error}=await supabase.from("account_records").select("record_name,data,updated_at").eq("account_id",activeAccount!.id).eq("category","research");if(error)throw error;return data??[];}});const buildingsProgress=useQuery({queryKey:["records",activeAccount?.id,"buildings"],enabled:!!activeAccount,queryFn:async()=>{const {data,error}=await supabase.from("account_records").select("record_name,data,updated_at").eq("account_id",activeAccount!.id).eq("category","buildings");if(error)throw error;return data??[];}});
 const [operation,setOperation]=useState<"train"|"promote">("train");
 const [calcMode,setCalcMode]=useState<"quantity"|"speedups">("quantity");
 const [troop,setTroop]=useState<"infantry"|"cavalry"|"archers">("infantry");
 const [fromTier,setFromTier]=useState(1);const [toTier,setToTier]=useState(1);
 const [quantity,setQuantity]=useState("0");const [available,setAvailable]=useState("0");
 const [speed,setSpeed]=useState("0");const [costReductionOverride,setCostReductionOverride]=useState("");const [days,setDays]=useState("0");const [hours,setHours]=useState("0");const [minutes,setMinutes]=useState("0");const [event,setEvent]=useState<"hog"|"kvk"|"sg"|"brawl"|"officer">("hog");const [t11Power,setT11Power]=useState("");const [kingdomDay,setKingdomDay]=useState("");useEffect(()=>{setCostReductionOverride("");setT11Power("");setKingdomDay("");},[activeAccount?.id,troop]);
 const troopDataset=troopReference.data?.data;const trainingCostReductionData=troopDataset?.training_cost_reduction??{percent_per_level:5,max_level:10,max_percent:50,research_ids:{infantry:"truegold-infantry-training",cavalry:"truegold-cavalry-training",archers:"truegold-archer-training"}};const sourcedTroops=troopDataset?.troops?.[troop] as any[]|undefined;const rows=sourcedTroops?.length?sourcedTroops.map(row=>[row.food,row.wood,row.stone,row.iron,row.time_seconds]) as number[][]:TROOP_TRAINING_DATA[troop] as number[][];const troopBuildingName=troop==="infantry"?"Barracks":troop==="cavalry"?"Stable":"Range";const savedBuildingPlan=(buildingsProgress.data??[]).find((row:any)=>row.record_name==="Building Upgrade Plans")?.data as any;const savedBuildingStageRaw=savedBuildingPlan?.truegold_levels?.[troopBuildingName];const savedBuildingStage=normalizeSavedTruegoldStage(savedBuildingStageRaw,troopBuildingName);const troopBuildingTGLevel=savedBuildingStage===""?null:Math.max(0,Math.min(10,Math.floor(Number(savedBuildingStage)/5)));const t11BuildingReady=troopBuildingTGLevel!==null&&troopBuildingTGLevel>=1;const t11PowerByTG=troopDataset?.t11_power_by_building_tg as number[]|undefined;const automaticT11Power=troopBuildingTGLevel===null?null:Number(t11PowerByTG?.[troopBuildingTGLevel]??0)||null;
 const target=rows[toTier-1];const source=rows[(operation==="promote"?fromTier:toTier)-1];const researchBranch=troop==="archers"?"Archer":troop==="cavalry"?"Cavalry":"Infantry";const trainingTechId=trainingCostReductionData.research_ids?.[troop]??(troop==="archers"?"truegold-archer-training":troop==="cavalry"?"truegold-cavalry-training":"truegold-infantry-training");const branchResearchRow=(researchProgress.data??[]).find((row:any)=>row.record_name==="war_academy_basic:progress:"+researchBranch);const allResearchRow=(researchProgress.data??[]).find((row:any)=>row.record_name==="war_academy_basic:progress:All");const branchTrainingValue=(branchResearchRow?.data as any)?.progress?.[trainingTechId]?.current;const allTrainingValue=(allResearchRow?.data as any)?.progress?.[trainingTechId]?.current;const branchUpdatedAt=Date.parse((branchResearchRow?.data as any)?.updated_at??branchResearchRow?.updated_at??"")||0;const allUpdatedAt=Date.parse((allResearchRow?.data as any)?.updated_at??allResearchRow?.updated_at??"")||0;const savedTrainingValue=branchTrainingValue==null?allTrainingValue:allTrainingValue==null?branchTrainingValue:branchUpdatedAt>=allUpdatedAt?branchTrainingValue:allTrainingValue;const savedTrainingLevel=Math.max(0,Math.min(Number(trainingCostReductionData.max_level??10),Number(savedTrainingValue)||0));const savedTrainingCostReduction=savedTrainingLevel*Number(trainingCostReductionData.percent_per_level??5);const enteredCostReduction=costReductionOverride.trim()===""?savedTrainingCostReduction:Math.max(0,Math.min(Number(trainingCostReductionData.max_percent??50),Number(costReductionOverride)||0));const effectiveCostReduction=toTier===11?enteredCostReduction:0;
 const validTier=operation==="train"||fromTier<toTier;
 const speedPct=Math.max(0,Number(speed)||0);const speedFactor=1+speedPct/100;
 const rawSpeedupSeconds=(Math.max(0,Number(days)||0)*86400)+(Math.max(0,Number(hours)||0)*3600)+(Math.max(0,Number(minutes)||0)*60);
 const perTroopTime=operation==="promote"?Math.max(0,target[4]-source[4]):target[4];
 const adjustedPerTroop=perTroopTime/speedFactor;
 const wanted=Math.max(0,Math.floor(Number(quantity)||0));
 const maxAvailable=Math.max(0,Math.floor(Number(available)||0));
 const speedupTroops=adjustedPerTroop>0?Math.floor(rawSpeedupSeconds/adjustedPerTroop):0;
 const resultCount=calcMode==="quantity"?(operation==="promote"?Math.min(wanted,maxAvailable):wanted):(operation==="promote"?Math.min(speedupTroops,maxAvailable):speedupTroops);
 const baseCostPerTroop=operation==="promote"?target.slice(0,4).map((v:number,i:number)=>Math.max(0,v-source[i])):target.slice(0,4);const costPerTroop=baseCostPerTroop.map((v:number)=>Math.floor(v*(1-effectiveCostReduction/100)));
 const totalCosts=costPerTroop.map((v:number)=>v*resultCount);
 const totalAdjusted=adjustedPerTroop*resultCount;
 const remainingSpeed=Math.max(0,rawSpeedupSeconds-totalAdjusted);
 const sourcedEventPoints=troopDataset?.event_points;const eventValues=(({hog:sourcedEventPoints?.hall_of_governors,kvk:sourcedEventPoints?.kingdom_of_power,sg:sourcedEventPoints?.strongest_governor,brawl:sourcedEventPoints?.alliance_brawl,officer:sourcedEventPoints?.officer_project_type1??sourcedEventPoints?.officer_project}) as any)[event] as number[]|undefined ?? (TROOP_EVENT_POINTS as any)[event] as number[];
 const t11EventStatus=toTier===11?(kingdomDay.trim()===""?"unknown":Number(kingdomDay)>=225?"eligible":"locked"):"eligible";
 const eventPerTroop=t11EventStatus!=="eligible"?null:operation==="promote"?eventValues[toTier-1]-eventValues[fromTier-1]:eventValues[toTier-1];
 const eventPoints=eventPerTroop===null?null:Math.max(0,eventPerTroop)*resultCount;
 const validT11Power=t11Power.trim()!==""&&Number.isInteger(Number(t11Power))&&Number(t11Power)>0;const targetPower=toTier===11?(validT11Power?Number(t11Power):automaticT11Power):Number(sourcedTroops?.[toTier-1]?.power??TROOP_POWER[toTier-1]);
 const sourcePower=operation==="promote"?(fromTier===11?(validT11Power?Number(t11Power):null):Number(sourcedTroops?.[fromTier-1]?.power??TROOP_POWER[fromTier-1])):0;
 const powerPerTroop=targetPower===null||sourcePower===null?null:Math.max(0,(targetPower as number)-(sourcePower as number));
 const powerGain=powerPerTroop===null?null:powerPerTroop*resultCount;
 const eventLabels={hog:gameEventName("hog",ar),kvk:gameEventName("kvk",ar),sg:gameEventName("sg",ar),brawl:gameEventName("brawl",ar),officer:gameEventName("officer_type1",ar)};
 const resources=ar?["طعام","خشب","حجر","حديد"]:["Food","Wood","Stone","Iron"];
 const troopNames=ar?{infantry:"مشاة",cavalry:"فرسان",archers:"رماة"}:{infantry:"Infantry",cavalry:"Cavalry",archers:"Archers"};
 const resourceLabels=resources;
 const setOperationMode=(v:"train"|"promote")=>{setOperation(v);setCalcMode("quantity");setCostReductionOverride("");if(v==="promote"&&fromTier>=toTier)setFromTier(Math.max(1,toTier-1));};
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"حاسبة القوات":"Troop Calculator"}</h2><p className="text-sm text-muted">{ar?"اختار تدريب قوات جديدة أو ترقية قوات موجودة.":"Choose fresh training or promote existing troops."}</p></div>
  <p className="text-xs text-muted">{ar?"تكاليف القوات ونقاط الأحداث للأنواع الثلاثة متقاطعة التحقق. تخفيض تكلفة T11 يُقرأ من أبحاث TG المحفوظة (5% لكل مستوى). قوة T11 المعروضة تقدير أساسي من مستوى TG للمبنى المحفوظ؛ قد تختلف حسب الأبحاث، فاستخدم معاينة المعسكر لتأكيد الرقم الفعلي.":"Troop costs and event points are cross-checked for all three troop types. T11 cost reduction reads saved TG Training research (5% per level). Displayed T11 power is a baseline estimate from the saved troop-building TG tier; research may change the actual value, so use the camp preview to confirm."}</p>
  <div className="grid grid-cols-2 gap-2">
   <Button variant={operation==="train"?"primary":"secondary"} onClick={()=>setOperationMode("train")}>{ar?"تدريب":"Training"}</Button>
   <Button variant={operation==="promote"?"primary":"secondary"} onClick={()=>setOperationMode("promote")}>{ar?"ترقية":"Upgrade"}</Button>
  </div>
  <Card className="space-y-3">
   <div className="grid grid-cols-3 gap-2">{(["infantry","cavalry","archers"] as const).map(k=><Button key={k} size="sm" variant={troop===k?"primary":"secondary"} onClick={()=>setTroop(k)}>{troopNames[k]}</Button>)}</div>
   <div className="grid gap-3 sm:grid-cols-2">
    {operation==="promote"&&<Field label={ar?"من مستوى الجنود":"Current troop tier"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={fromTier} onChange={e=>setFromTier(Number(e.target.value))}>{Array.from({length:10},(_,i)=><option key={i} value={i+1}>T{i+1}</option>)}</select></Field>}
    <Field label={ar?"المستوى المستهدف":"Target tier"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={toTier} onChange={e=>setToTier(Number(e.target.value))}>{Array.from({length:11},(_,i)=><option key={i} value={i+1}>T{i+1}</option>)}</select></Field>
    <Field label={ar?"سرعة التدريب من اللعبة (%)":"In-game training speed (%)"}><Input type="number" min="0" step="0.1" value={speed} onChange={e=>setSpeed(e.target.value)}/></Field><Field label={ar?"تخفيض تكلفة قوات T11 (%) — فارغ = الأبحاث المحفوظة":"T11 troop cost reduction (%) — blank uses saved research"}><Input type="number" min="0" max={Number(trainingCostReductionData.max_percent??50)} step="1" value={costReductionOverride} placeholder={String(savedTrainingCostReduction)} onChange={e=>setCostReductionOverride(e.target.value)}/><p className="mt-1 text-[10px] text-muted">{ar?"من الأبحاث المحفوظة: "+savedTrainingCostReduction+"% (المستوى "+savedTrainingLevel+"/"+Number(trainingCostReductionData.max_level??10)+")":"Saved research: "+savedTrainingCostReduction+"% (level "+savedTrainingLevel+"/"+Number(trainingCostReductionData.max_level??10)+")"}</p></Field>
    <Field label={ar?"الحدث لحساب النقاط":"Event points table"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value as any)}>{(["hog","kvk","sg","brawl","officer"] as const).map(k=><option key={k} value={k}>{k==="officer"?eventLabels.officer:gameEventName(k,ar)}</option>)}</select></Field>
    {toTier===11&&<Field label={ar?"عمر المملكة بالأيام":"Kingdom age (days)"}><Input type="number" min="1" value={kingdomDay} onChange={e=>setKingdomDay(e.target.value)} placeholder={ar?"مثال: 300":"e.g. 300"}/></Field>}
    {toTier===11&&<Field label={ar?"قوة T11 (تقدير من TG المحفوظ؛ أدخل معاينة المعسكر للتأكيد)":"T11 power (TG estimate; override with camp preview)"}><Input type="number" min="0" value={t11Power} onChange={e=>setT11Power(e.target.value)} placeholder={automaticT11Power===null?(ar?"أدخلها من معاينة المعسكر":"Enter from camp preview"):String(automaticT11Power)}/><p className="mt-1 text-[10px] text-muted">{automaticT11Power===null?(ar?"احفظ مرحلة TG للمبنى في حاسبة المباني أو أدخل القوة يدويًا.":"Save this troop building’s TG stage in the Buildings calculator or enter power manually."):(ar?"المبنى المحفوظ: TG"+troopBuildingTGLevel+" · القوة التلقائية: "+automaticT11Power:"Saved building: TG"+troopBuildingTGLevel+" · Auto power: "+automaticT11Power)}</p></Field>}{toTier===11&&troopBuildingTGLevel!==null&&!t11BuildingReady&&<p className="text-xs text-amber-300">{ar?"T11 يحتاج إكمال مبنى القوات إلى TG1 على الأقل، بالإضافة إلى بحث فتح T11 في War Academy. القوة المعروضة لا تعني أن التدريب متاح بالفعل.":"T11 requires the troop building to complete at least TG1 and the matching T11 unlock research in War Academy. The displayed power does not mean training is unlocked yet."}</p>}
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
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"نقاط الحدث":"Event points · "+eventLabels[event]}</p><b>{eventPoints===null?(t11EventStatus==="unknown"?(ar?"أدخل عمر المملكة":"Enter kingdom age"):ar?"غير متاح قبل اليوم 225":"Unavailable before day 225"):fmtTroopNumber(eventPoints)}</b></div>
   </div>
   <div className="grid grid-cols-2 gap-2">
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الوقت بعد السرعة":"Adjusted time"}</p><b>{validTier?fmtTroopDuration(totalAdjusted):"—"}</b></div>
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الوقت لكل جندي":"Time per troop"}</p><b>{validTier?fmtTroopDuration(adjustedPerTroop):"—"}</b></div>
   </div>
   {calcMode==="speedups"&&<p className="text-xs text-muted">{ar?"المتبقي من التسريعات بعد إتمام العدد المحسوب: ":"Speedups remaining after this plan: "}{fmtTroopDuration(remainingSpeed)}</p>}
   <div><h4 className="mb-2 text-sm font-semibold">{ar?"الموارد المطلوبة — محسوبة تلقائيًا":"Required resources — calculated automatically"}</h4><div className="grid grid-cols-2 gap-2">{totalCosts.map((v:number,i:number)=><div key={i} className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{resourceLabels[i]}</p><b className="tabular-nums">{validTier?fmtTroopNumber(v):"—"}</b><p className="text-[10px] text-muted">{ar?"لكل جندي: ":"Per troop: "}{fmtTroopNumber(costPerTroop[i])}</p></div>)}</div></div>
   <p className="text-xs text-muted">{ar?"تخفيض أبحاث TG Training يُطبق على تدريب وترقية قوات T11 فقط، حتى 50%. اترك الحقل فارغًا لاستخدام مستوى البحث المحفوظ؛ والتقريب قد يختلف بوحدات بسيطة عن اللعبة.":"TG Training research reduces both T11 training and promotion costs only, up to 50%. Leave the field blank to use saved research. In-game rounding may differ by a few units."}</p>
  </Card>
 </div>;
}

const GOVERNOR_CHARM_BASE_STEPS=[
[5,5,205700,9,625],[40,15,82300,3,1250],[60,40,82000,4,3125],[80,100,82000,3,8750],
[100,200,124000,6,11250],[120,300,124000,5,12500],[140,400,124000,5,12500],[200,400,124000,5,13000],
[300,400,124000,5,14000],[420,420,124000,5,15000],[560,420,124000,5,16000],[580,600,96000,4,18000],
[610,780,96000,4,21000],[645,960,96000,4,24000],[685,1140,96000,4,27000],[730,1320,96000,4,30000],
[780,1500,96000,4,33000],[835,1680,96000,4,36000],[895,1860,96000,4,39000],[960,2040,96000,4,42000],
[1030,2220,96000,4,45000],[1105,2400,96000,4,48000]
];
const GOVERNOR_CHARM_STEPS:any[]=[
 ...GOVERNOR_CHARM_BASE_STEPS.slice(0,5).map((x:any,i:number)=>[...x,"Level "+(i+1)]),
 ...GOVERNOR_CHARM_BASE_STEPS.slice(5).flatMap((x:any,i:number)=>Array.from({length:5},(_,n)=>[x[0]/5,x[1]/5,x[2]/5,x[3]/5,x[4]/5,n===4?"Level "+(i+6):"Level "+(i+5)+" · "+(n+1)+"/5"]))
];
const CHARM_EVENT_MULTIPLIERS={hog:3500,kvk:70,sg:70,brawl:45,officer_type1:70,officer_type2:0};
function governorCharmDisplayLevel(stepIndex:number){if(stepIndex<=0)return 0;if(stepIndex<=5)return stepIndex;return 5+Math.floor((stepIndex-5)/5);}
function governorCharmImage(troop:string,stepIndex:number){const level=Math.max(1,Math.min(22,governorCharmDisplayLevel(stepIndex)||1));const family=troop==="Infantry"?"infantry":troop==="Archers"?"archery":"cavalry";return `https://kingshotoptimizer.com/images/charms-cards/${family}_lvl${level}.webp`; }
function governorCharmQuality(stepIndex:number,ar:boolean){const level=governorCharmDisplayLevel(stepIndex);const q=level<=2?{en:"Uncommon",ar:"غير شائع",cls:"text-slate-300"}:level<=4?{en:"Rare",ar:"نادر",cls:"text-sky-400"}:level<=7?{en:"Epic",ar:"ملحمي",cls:"text-violet-400"}:{en:"Mythic",ar:"أسطوري",cls:"text-amber-300"};return {...q,label:ar?q.ar:q.en};}
const GOVERNOR_CHARM_SLOTS=[
 {key:"hood",piece:"Hood",arPiece:"غطاء الرأس",troop:"Cavalry",type:"Keenness",arType:"الحِدّة",icon:"https://kingshotoptimizer.com/images/charms-cards/cavalry_lvl1.webp"},
 {key:"charmstone",piece:"Charmstone",arPiece:"حجر التعويذة",troop:"Cavalry",type:"Keenness",arType:"الشراسة",icon:"https://kingshotoptimizer.com/images/charms-cards/cavalry_lvl1.webp"},
 {key:"cloak",piece:"Cloak",arPiece:"العباءة",troop:"Infantry",type:"Protection",arType:"الحماية",icon:"https://kingshotoptimizer.com/images/charms-cards/infantry_lvl1.webp"},
 {key:"breeches",piece:"Breeches",arPiece:"السروال",troop:"Infantry",type:"Protection",arType:"الحماية",icon:"https://kingshotoptimizer.com/images/charms-cards/infantry_lvl1.webp"},
 {key:"ring",piece:"Ring",arPiece:"الخاتم",troop:"Archers",type:"Vision",arType:"الرؤية",icon:"https://kingshotoptimizer.com/images/charms-cards/archery_lvl1.webp"},
 {key:"staff",piece:"Staff",arPiece:"العصا",troop:"Archers",type:"Vision",arType:"الرؤية",icon:"https://kingshotoptimizer.com/images/charms-cards/archery_lvl1.webp"}
];
export function GovernorCharmCalculatorPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();const charmReference=useQuery({queryKey:["game-reference","governor-charms-calculator"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("data,status,confidence").eq("dataset_key","governor_charms").maybeSingle();if(error)throw error;return data as any;},staleTime:300000});const charmSteps=(charmReference.data?.status==="verified"&&charmReference.data?.confidence==="cross_checked"&&Array.isArray(charmReference.data?.data?.steps)&&charmReference.data.data.steps.length===90?charmReference.data.data.steps:GOVERNOR_CHARM_STEPS) as any[];
 const [plans,setPlans]=useState<any>(()=>Object.fromEntries(GOVERNOR_CHARM_SLOTS.flatMap(x=>[1,2,3].map(n=>[x.key+"_"+n,{current:0,target:0}]))));
 const [event,setEvent]=useState<"hog"|"kvk"|"sg"|"brawl"|"officer_type1"|"officer_type2">("hog");
 const [guides,setGuides]=useState("0");const [designs,setDesigns]=useState("0");
 const [allTarget,setAllTarget]=useState(0);const [allCurrent,setAllCurrent]=useState(0);
 const [pieceTargets,setPieceTargets]=useState<any>({});
 const savedCharms=useRecords(activeAccount?.id,"charms");const [loadedCharmAccount,setLoadedCharmAccount]=useState<string|null>(null);
 useEffect(()=>{if(!activeAccount||!savedCharms.isSuccess)return;const record=(savedCharms.data??[]).find(r=>r.record_name==="Governor Charms Plan");const saved=(record?.data as any)??{};const pieces=saved.pieces;setPlans(Object.fromEntries(GOVERNOR_CHARM_SLOTS.flatMap(x=>[1,2,3].map(n=>{const key=x.key+"_"+n;const p=pieces?.[key]??{current:0,target:0};const current=Math.max(0,Math.min(charmSteps.length,Number(p.current)||0));return [key,{current,target:Math.max(current,Math.min(charmSteps.length,Number(p.target)||0))}]}))));setEvent(saved.event==="officer"?"officer_type1":(["hog","kvk","sg","brawl","officer_type1","officer_type2"].includes(saved.event)?saved.event:"hog"));setGuides(String(saved.inventory?.guides??0));setDesigns(String(saved.inventory?.designs??0));setLoadedCharmAccount(activeAccount.id);},[activeAccount?.id,savedCharms.data,savedCharms.isSuccess]);
 const nf=(v:number)=>Math.round(v).toLocaleString();
 const updatePlan=(key:string,field:"current"|"target",value:string)=>setPlans((p:any)=>{const nextValue=Math.max(0,Math.min(charmSteps.length,Number(value)||0));const old=p[key]??{current:0,target:0};return {...p,[key]:field==="current"?{current:nextValue,target:Math.max(nextValue,old.target)}:{...old,target:Math.max(old.current,nextValue)}};});
 const applyKeys=(keys:string[],target:number)=>setPlans((p:any)=>{const next={...p};keys.forEach(k=>{next[k]={...next[k],target:Math.max(next[k].current,Math.min(charmSteps.length,target))}});return next;});
 const applyCurrentKeys=(keys:string[],current:number)=>setPlans((p:any)=>{const next={...p};keys.forEach(k=>{const value=Math.max(0,Math.min(charmSteps.length,current));next[k]={current:value,target:Math.max(value,next[k].target)}});return next;});
 const rows=GOVERNOR_CHARM_SLOTS.map(slot=>{const charms=[1,2,3].map(number=>{const key=slot.key+"_"+number;const current=plans[key]?.current??0,target=Math.max(current,plans[key]?.target??0);const steps=charmSteps.slice(current,target);const total=steps.reduce((a:any,x:any)=>({guides:a.guides+x[0],designs:a.designs+x[1],power:a.power+x[2],score:a.score+x[4],stats:a.stats+x[3]}),{guides:0,designs:0,power:0,score:0,stats:0});return {key,number,current,target,steps,total};});const total=charms.reduce((a:any,x:any)=>({guides:a.guides+x.total.guides,designs:a.designs+x.total.designs,power:a.power+x.total.power,score:a.score+x.total.score,stats:a.stats+x.total.stats}),{guides:0,designs:0,power:0,score:0,stats:0});return {...slot,charms,total};});
 const totals=rows.reduce((a:any,x:any)=>({guides:a.guides+x.total.guides,designs:a.designs+x.total.designs,power:a.power+x.total.power,score:a.score+x.total.score,stats:a.stats+x.total.stats}),{guides:0,designs:0,power:0,score:0,stats:0});
 const statsByTroop:any=rows.reduce((a:any,x:any)=>({...a,[x.troop]:a[x.troop]+x.total.stats}),{Infantry:0,Archers:0,Cavalry:0});
 const multiplier=CHARM_EVENT_MULTIPLIERS[event];const eventPoints=totals.score*multiplier;const eventName=gameEventName(event,ar);
 const save=useMutation({mutationFn:async()=>{if(!activeAccount)throw Error("No active account");const payload={record_name:"Governor Charms Plan",data:{pieces:plans,event,inventory:{guides:Number(guides)||0,designs:Number(designs)||0},updated_at:new Date().toISOString()}};const old=await supabase.from("account_records").select("id").eq("account_id",activeAccount.id).eq("category","charms").eq("record_name",payload.record_name).maybeSingle();if(old.error)throw old.error;const res=old.data?await supabase.from("account_records").update({data:payload.data}).eq("id",old.data.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"charms",...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"charms"]});toast.success(ar?"تم حفظ خطة التمائم":"Charm plan saved");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 const labels=[{value:0,label:ar?"غير مطوّرة":"Not owned"},...charmSteps.map((x:any,i:number)=>({value:i+1,label:ar?x[5].replace("Level ","المستوى ").replace(" · "," · "):x[5]}))];
 const troopLabel:any={Infantry:ar?"المشاة":"Infantry",Cavalry:ar?"الفرسان":"Cavalry",Archers:ar?"الرماة":"Archers"};
 const troopColor:any={Infantry:"text-emerald-300",Cavalry:"text-sky-300",Archers:"text-amber-300"};
 const targetAll=()=>applyKeys(rows.flatMap(x=>x.charms.map((c:any)=>c.key)),allTarget);
 const currentAll=()=>applyCurrentKeys(rows.flatMap(x=>x.charms.map((c:any)=>c.key)),allCurrent);
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"مخطط تمائم الحاكم":"Governor Charm Planner"}</h2><p className="text-sm text-muted">{ar?"18 تميمة على 6 قطع عتاد؛ كل قطعة فيها 3 جواهر. حدّد من/إلى لكل جوهرة أو طبّق مستوى موحّدًا على مجموعة.":"18 charms across 6 Governor Gear pieces; each piece holds 3 gems. Set from/to levels per gem or apply one target to a group."}</p></div><details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-xs font-medium">{ar?"ملاحظات تكلفة التمائم":"Charm cost reference"}</summary><p className="mt-2 text-xs text-muted">{ar?"كل تميمة لها 90 خطوة شراء حتى المستوى 22، بما فيها أربع خطوات 1/5–4/5 بين المستويات من 5 فصاعدًا. التميمة الواحدة حتى الماكس: 10,880 دليلًا و19,200 تصميم و471,000 نقطة تميمة و+99% إحصائيات. إجمالي 18 تميمة: 195,840 دليلًا و345,600 تصميم و8,478,000 نقطة.":"Each charm has 90 purchase steps through level 22, including four 1/5–4/5 substeps between levels from level 5 onward. One maxed charm costs 10,880 Guides and 19,200 Designs, adds 471,000 Charm Score and +99% stats. All 18 total 195,840 Guides, 345,600 Designs and 8,478,000 Charm Score."}</p></details>
  <Card className="space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{ar?"الخانات الست لتمائم الحاكم":"Six Governor Gear charm slots"}</h3><Badge>{rows.reduce((n:number,x:any)=>n+x.charms.length,0)} / 18</Badge></div>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {rows.map((slot:any)=>{const keys=slot.charms.map((c:any)=>c.key);const selectedTarget=pieceTargets[slot.key]??Math.max(...slot.charms.map((c:any)=>c.target));const troopName=troopLabel[slot.troop];return <section key={slot.key} className="min-w-0 space-y-3 rounded-2xl border border-line bg-panel2 p-3">
     <div className="flex items-center gap-3">
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-panel"><img src={governorCharmImage(slot.troop,slot.charms[0]?.current??0)} alt="" className="h-10 w-10 object-contain"/></div>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="font-semibold">{ar?slot.arPiece:slot.piece}</h4><Badge>{ar?slot.arType:slot.type}</Badge></div><p className={`mt-1 text-xs ${troopColor[slot.troop]}`}>{troopName} · {ar?"صحة + فتك":"Health + Lethality"}</p></div>
     </div>
     <div className="grid grid-cols-3 gap-2">
      {slot.charms.map((charm:any)=>{const quality=governorCharmQuality(charm.current,ar);const targetQuality=governorCharmQuality(charm.target,ar);const hasTarget=charm.target>charm.current;return <div key={charm.key} className="min-w-0 rounded-xl border border-line bg-panel p-2 text-center">
       <div className="flex min-h-[82px] items-center justify-center gap-1">
        <div className="min-w-0"><img src={governorCharmImage(slot.troop,charm.current)} alt={ar?"جوهرة التميمة الحالية":"Current charm gem"} className="mx-auto h-12 w-12 object-contain"/><span className="block text-[10px] font-semibold">{charm.current===0?(ar?"غير مطوّرة":"Unowned"):labels[charm.current]?.label.replace(ar?"المستوى ":"Level ","Lv ")}</span></div>
        {hasTarget&&<><span className="text-[10px] text-muted">→</span><div className="min-w-0"><img src={governorCharmImage(slot.troop,charm.target)} alt={ar?"شكل الجوهرة بعد الترقية":"Target charm gem"} className="mx-auto h-12 w-12 object-contain"/><span className="block text-[10px] font-semibold text-gold">{labels[charm.target]?.label.replace(ar?"المستوى ":"Level ","Lv ")}</span></div></>}
       </div>
       <p className={`mb-2 truncate text-[10px] ${quality.cls}`}>{charm.current===0?(ar?"لا يوجد مستوى":"No level"):quality.label}</p>
       <div className="space-y-2 text-left">
        <Field label={ar?"من · الحالي":"From · current"}><select className="h-8 w-full rounded-lg border border-line bg-[#0b1422] px-1 text-[10px]" value={charm.current} onChange={e=>updatePlan(charm.key,"current",e.target.value)}>{labels.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></Field>
        <Field label={ar?"إلى · المستهدف":"To · target"}><select className="h-8 w-full rounded-lg border border-line bg-[#0b1422] px-1 text-[10px]" value={charm.target} onChange={e=>updatePlan(charm.key,"target",e.target.value)}>{labels.map(x=><option key={x.value} value={x.value} disabled={x.value<charm.current}>{x.label}</option>)}</select></Field>
       </div>
       {hasTarget&&<p className={`mt-2 text-[9px] ${targetQuality.cls}`}>{ar?"بعد الترقية: ":"After: "}{targetQuality.label}</p>}
      </div>;})}
     </div>
     <div className="space-y-2 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{ar?"تطبيق مستوى على الثلاثة":"Apply one target to all 3"}</span><Badge>{slot.charms.filter((c:any)=>c.target>c.current).length}/3</Badge></div>
      <div className="flex gap-2"><select className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-[#0b1422] px-2 text-xs" value={selectedTarget} onChange={e=>setPieceTargets((p:any)=>({...p,[slot.key]:Number(e.target.value)}))}>{labels.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select><Button size="sm" variant="secondary" onClick={()=>applyKeys(keys,Number(selectedTarget))}>{ar?"تطبيق على الثلاثة":"Apply to 3"}</Button></div>
      <div className="grid grid-cols-2 gap-2 text-[10px] text-muted"><span>{ar?"أدلة: ":"Guides: "}<b className="text-foreground">{nf(slot.total.guides)}</b></span><span>{ar?"تصميمات: ":"Designs: "}<b className="text-foreground">{nf(slot.total.designs)}</b></span><span>{ar?"زيادة الصحة/الفتك: ":"Health/Lethality: "}<b className="text-foreground">+{slot.total.stats.toFixed(2)}%</b></span><span>{ar?"قوة: ":"Power: "}<b className="text-foreground">{nf(slot.total.power)}</b></span></div>
     </div>
    </section>;})}
   </div>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"تطبيق جماعي على كل التمائم":"Bulk controls · all 18 charms"}</h3>
   <div className="grid gap-3 md:grid-cols-2">
    <div className="space-y-2 rounded-xl bg-panel2 p-3"><b className="text-sm">{ar?"ترقية الكل إلى":"Upgrade all to"}</b><p className="text-xs text-muted">{ar?"يحدد المستوى المستهدف لكل الجواهر الـ18 مع الحفاظ على أن المستهدف لا يقل عن الحالي.":"Set the target level for all 18 gems without lowering any current level."}</p><div className="flex gap-2"><select className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-[#0b1422] px-2 text-xs" value={allTarget} onChange={e=>setAllTarget(Number(e.target.value))}>{labels.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select><Button size="sm" variant="primary" onClick={targetAll}>{ar?"تطبيق":"Apply"}</Button></div></div>
    <div className="space-y-2 rounded-xl bg-panel2 p-3"><b className="text-sm">{ar?"الكل يبدأ من هنا":"Set all current levels"}</b><p className="text-xs text-muted">{ar?"يحدّث المستوى الحالي المسجل لكل الجواهر الـ18؛ استخدمه لمزامنة نقطة البداية مع اللعبة.":"Set the recorded current level for all 18 gems; use this to align the planner with your in-game levels."}</p><div className="flex gap-2"><select className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-[#0b1422] px-2 text-xs" value={allCurrent} onChange={e=>setAllCurrent(Number(e.target.value))}>{labels.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select><Button size="sm" variant="secondary" onClick={currentAll}>{ar?"تطبيق كبداية":"Set starting level"}</Button></div></div>
   </div>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"المخزون والحدث":"Inventory & event"}</h3>
   <div className="grid gap-3 sm:grid-cols-3">
    <Field label={ar?"أدلة التمائم المتاحة":"Charm Guides owned"}><Input type="number" min="0" value={guides} onChange={e=>setGuides(e.target.value)}/></Field>
    <Field label={ar?"تصميمات التمائم المتاحة":"Charm Designs owned"}><Input type="number" min="0" value={designs} onChange={e=>setDesigns(e.target.value)}/></Field>
    <Field label={ar?"الحدث":"Event"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value as any)}>{(["hog","kvk","sg","brawl","officer_type1","officer_type2"] as const).map(k=><option key={k} value={k}>{gameEventName(k,ar)}</option>)}</select></Field>
   </div>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"إجمالي خطة الترقية":"Upgrade plan totals"}</h3>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[ar?"أدلة مطلوبة":"Guides required",totals.guides],[ar?"تصميمات مطلوبة":"Designs required",totals.designs],[ar?"القوة المكتسبة":"Power gained",totals.power],[ar?"نقاط الحدث":"Event points · "+eventName,eventPoints]].map(([label,value]:any)=><div key={label} className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{label}</p><b className="text-lg tabular-nums">{nf(value)}</b></div>)}</div>
   <p className="text-xs text-muted">{ar?"نقاط الحدث مبنية على معاملات مرجعية؛ راجع يوم الحدث وقواعده داخل اللعبة قبل الصرف.":"Event points use reference multipliers; verify the live event day and scoring rules before spending."}</p>
   <div className="grid grid-cols-3 gap-2">{(["Infantry","Cavalry","Archers"] as const).map(troop=><div key={troop} className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{troopLabel[troop]} · H/L</p><b>{statsByTroop[troop].toFixed(2)}%</b></div>)}</div>
   <div className="grid grid-cols-2 gap-2 text-sm"><p>{ar?"نقص الأدلة: ":"Guides short: "}<b>{nf(Math.max(0,totals.guides-(Number(guides)||0)))}</b></p><p>{ar?"نقص التصميمات: ":"Designs short: "}<b>{nf(Math.max(0,totals.designs-(Number(designs)||0)))}</b></p></div>
   <p className="text-xs leading-5 text-muted">{ar?"المستويات من 1 إلى 5 مباشرة، وبعدها 4 مراحل وسيطة ثم إكمال المستوى التالي. كل خطوة محسوبة بتكلفتها وBonus الصحة والفتك. بيانات التكلفة من Kingshot.net وKingshot Optimizer؛ صور الجواهر من مكتبة صور Kingshot Optimizer.":"Levels 1–5 are direct; later levels include four intermediate stages before completing the next level. Every step is costed separately with its Health/Lethality bonus. Cost data: Kingshot.net and Kingshot Optimizer; gem artwork: Kingshot Optimizer image library."}</p>
   <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted">{ar?"الحفظ لا يغيّر مستويات اللعبة؛ حدّث الحالي بعد تنفيذ الترقية داخل اللعبة.":"Saving does not change in-game levels; update Current after completing upgrades in-game."}</span><Button variant="primary" disabled={save.isPending||loadedCharmAccount!==activeAccount?.id} onClick={()=>save.mutate()}>{ar?"حفظ الخطة للحساب النشط":"Save plan to active account"}</Button></div>
  </Card>
 </div>;
}
const GOVERNOR_GEAR_STEPS=[
[1500,15,0,1125,224400,9.35],[3800,40,0,1875,81600,12.75],[7000,70,0,3000,102000,17],[9700,95,0,4500,102000,21.25],
[1000,10,45,5100,102000,25.5],[1000,10,50,5440,102000,29.75],[1500,15,60,3230,102000,34],[1500,15,70,3230,69360,36.89],
[6500,65,40,3225,69360,39.78],[8000,80,50,3225,69360,42.67],[10000,95,60,3440,69360,45.56],[11000,110,70,3440,69360,48.45],
[13000,130,85,4085,69360,51.34],[15000,160,100,4085,69360,54.23],[22000,220,40,6250,61200,56.78],[23000,230,40,6250,61200,59.33],
[25000,250,45,6250,61200,61.88],[26000,260,45,6250,61200,64.43],[28000,280,45,6250,61200,66.98],[30000,300,55,6250,61200,69.53],
[32000,320,55,6250,61200,72.08],[35000,340,55,6250,61200,74.63],[38000,360,55,6250,61200,77.18],[43000,430,75,6250,61200,79.73],
[45000,460,80,6250,61200,82.28],[48000,500,85,6250,65280,84.83],
[60000,600,120,9000,57120,87.38],[70000,700,140,9000,61200,89.93],[80000,800,160,9000,61200,92.48],[90000,900,180,9000,60480,95],
[108000,1080,220,12000,60000,97.5],[114000,1140,230,12000,60000,100],[121000,1210,240,12000,60000,102.5],[128000,1280,250,12000,60000,105],
[154000,1540,300,12000,60000,107.5],[163000,1630,320,12000,60000,110],[173000,1730,340,12000,60000,112.5],[183000,1830,360,12000,60000,115],
[220000,2200,430,20000,60000,117.5],[233000,2330,460,20000,60000,120],[247000,2470,490,20000,60000,122.5],[264000,2640,520,20000,60000,125],
[288000,2880,570,25000,66000,127.75],[302000,3020,600,25000,66000,130.5],[317000,3170,630,25000,66000,133.25],[333000,3330,660,25000,66000,136],
[358000,3580,720,30000,66000,138.75],[384000,3840,770,30000,66000,141.5],[403000,4030,810,30000,66000,144.25],[423000,4230,850,30000,66000,147],
[451000,4510,910,35000,72000,150],[479000,4790,970,35000,72000,153],[507000,5070,1030,35000,72000,156],[535000,5350,1090,35000,72000,159],
[548000,5480,1110,40000,72000,162],[565000,5650,1140,40000,72000,165],[582000,5820,1170,40000,72000,168],[599000,5990,1210,40000,72000,171]
];
const GOVERNOR_GEAR_NAMES=["Green","Green ★","Blue","Blue ★","Blue ★★","Blue ★★★","Purple","Purple ★","Purple ★★","Purple ★★★","Purple T1","Purple T1 ★","Purple T1 ★★","Purple T1 ★★★","Gold","Gold ★","Gold ★★","Gold ★★★","Gold T1","Gold T1 ★","Gold T1 ★★","Gold T1 ★★★","Gold T2","Gold T2 ★","Gold T2 ★★","Gold T2 ★★★","Gold T3","Gold T3 ★","Gold T3 ★★","Gold T3 ★★★","Red","Red ★","Red ★★","Red ★★★","Red T1","Red T1 ★","Red T1 ★★","Red T1 ★★★","Red T2","Red T2 ★","Red T2 ★★","Red T2 ★★★","Red T3","Red T3 ★","Red T3 ★★","Red T3 ★★★","Red T4","Red T4 ★","Red T4 ★★","Red T4 ★★★","Red T5","Red T5 ★","Red T5 ★★","Red T5 ★★★","Red T6","Red T6 ★","Red T6 ★★","Red T6 ★★★"];
const GOVERNOR_GEAR_CALCULATOR_STEPS=GOVERNOR_GEAR_STEPS.flatMap((row,index)=>{
 if(index<=25)return [{cost:row,name:GOVERNOR_GEAR_NAMES[index]}];
 const previousStat=GOVERNOR_GEAR_STEPS[index-1][5];
 const parts=Array.from({length:5},(_,part)=>{
  const ratio=(part+1)/5;
  const cost=row.slice(0,5).map(value=>value/5);
  const stat=previousStat+(row[5]-previousStat)*ratio;
  return {cost:[...cost,stat],name:part===4?GOVERNOR_GEAR_NAMES[index]:`${GOVERNOR_GEAR_NAMES[index-1]} · ${part+1}/5`};
 });
 return parts;
});

const GOVERNOR_GEAR_SET_BONUSES=[2,2.5,3,3.5,4,4.5,...Array(4).fill(5),...Array(4).fill(6),...Array(4).fill(7),...Array(4).fill(8),...Array(4).fill(9),...Array(4).fill(10),...Array(4).fill(12),...Array(4).fill(14),...Array(4).fill(16.5),...Array(4).fill(19.5),...Array(4).fill(23),...Array(4).fill(26.5),...Array(4).fill(30)];
function governorGearBaseTierIndex(stepIndex:number){if(stepIndex<=26)return Math.max(0,stepIndex-1);return 26+Math.floor((stepIndex-27)/5);}
function governorGearCompletedTierIndex(stepIndex:number){if(stepIndex<=26)return Math.max(0,stepIndex-1);return 25+Math.floor((stepIndex-26)/5);}
function governorGearTierKey(stepIndex:number){if(stepIndex<=0)return "none";const base=governorGearCompletedTierIndex(stepIndex);return (GOVERNOR_GEAR_NAMES[base]??"unknown").replace(/ ★.*$/,"");}
function calculateGovernorGearSetBonuses(levels:number[],setBonuses:number[]=GOVERNOR_GEAR_SET_BONUSES){const groups=new Map<string,number[]>();for(const level of levels){const key=governorGearTierKey(level);if(key!=="none"){const group=groups.get(key)??[];group.push(level);groups.set(key,group);}}let defense=0,attack=0,defenseTier="",attackTier="";for(const [tier,members] of groups){if(members.length<3)continue;const minLevel=Math.min(...members);const base=governorGearCompletedTierIndex(minLevel);const bonus=setBonuses[base]??0;if(bonus>defense){defense=bonus;defenseTier=tier;}if(members.length===6&&bonus>attack){attack=bonus;attackTier=tier;}}return {defense,attack,defenseTier,attackTier};}
const GOVERNOR_GEAR_SLOTS=[{key:"cap",name:"Hood",arName:"غطاء الرأس",troop:"Cavalry",image:"https://kingshotoptimizer.com/images/governor-gear-cards/cavalry_gear_1_green_t0_s0.webp"},{key:"watch",name:"Charmstone",arName:"حجر التعويذة",troop:"Cavalry",image:"https://kingshotoptimizer.com/images/governor-gear-cards/cavalry_gear_2_green_t0_s0.webp"},{key:"coat",name:"Cloak",arName:"العباءة",troop:"Infantry",image:"https://kingshotoptimizer.com/images/governor-gear-cards/infantry_gear_1_green_t0_s0.webp"},{key:"pants",name:"Breeches",arName:"السروال",troop:"Infantry",image:"https://kingshotoptimizer.com/images/governor-gear-cards/infantry_gear_2_green_t0_s0.webp"},{key:"belt",name:"Ring",arName:"الخاتم",troop:"Archers",image:"https://kingshotoptimizer.com/images/governor-gear-cards/archery_gear_1_green_t0_s0.webp"},{key:"weapon",name:"Staff",arName:"العصا",troop:"Archers",image:"https://kingshotoptimizer.com/images/governor-gear-cards/archery_gear_2_green_t0_s0.webp"}];
function governorGearDetails(stepIndex:number){
 if(stepIndex<=0)return {tier:0,stars:0,label:"",progress:""};
 const base=governorGearBaseTierIndex(stepIndex);
 const name=GOVERNOR_GEAR_NAMES[base]??"";
 const tier=Number(name.match(/T(\d+)/)?.[1]??0);
 const stars=(name.match(/★/g)??[]).length;
 const partial=stepIndex>26?(stepIndex-26)%5:0;
 return {tier,stars,label:tier>0?`T${tier}_${stars}`:"",progress:partial>0?`${partial}/5`:""};
}
function governorGearStepLabel(stepIndex:number,ar:boolean){const step=GOVERNOR_GEAR_CALCULATOR_STEPS[stepIndex-1];if(!step)return ar?"غير مصنوع":"Not crafted";const details=governorGearDetails(stepIndex);const baseIndex=governorGearBaseTierIndex(stepIndex);const rawName=GOVERNOR_GEAR_NAMES[baseIndex]??step.name;if(details.tier>0){const colorName=rawName.replace(/ T\d+.*$/,"");return `${governorGearName(colorName,ar)} · T${details.tier}_${details.stars}${details.progress?" · "+details.progress:""}`;}return governorGearName(rawName,ar);}
function governorGearImage(slotKey:string,stepIndex:number){
 if(stepIndex<=0)return GOVERNOR_GEAR_SLOTS.find(x=>x.key===slotKey)?.image??"";
 const base=governorGearBaseTierIndex(stepIndex);
 const color=base<=1?"green":base<=5?"blue":base<=13?"purple":base<=29?"gold":"red";
 const {tier,stars}=governorGearDetails(stepIndex);
 const slot=GOVERNOR_GEAR_SLOTS.find(x=>x.key===slotKey);
 if(!slot)return "";
 const family=slotKey==="cap"||slotKey==="watch"?"cavalry":slotKey==="coat"||slotKey==="pants"?"infantry":"archery";
 const piece=slotKey==="cap"||slotKey==="coat"||slotKey==="belt"?1:2;
 return `https://kingshotoptimizer.com/images/governor-gear-cards/${family}_gear_${piece}_${color}_t${tier}_s${stars}.webp`;
}
const GEAR_EVENT_MULTIPLIERS={hog:1800,kvk:36,sg:36,brawl:22,officer_type1:0,officer_type2:70,armament:3};
export function GovernorGearCalculatorPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();const gearReference=useQuery({queryKey:["game-reference","governor-gear-calculator"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("data,status,confidence").eq("dataset_key","governor_gear").maybeSingle();if(error)throw error;return data as any;},staleTime:300000});const gearSteps=(gearReference.data?.status==="verified"&&gearReference.data?.confidence==="cross_checked"&&Array.isArray(gearReference.data?.data?.steps)&&gearReference.data.data.steps.length===186?gearReference.data.data.steps:GOVERNOR_GEAR_CALCULATOR_STEPS) as any[];const setBonusTable=(Array.isArray(gearReference.data?.data?.set_bonuses)?gearReference.data.data.set_bonuses:GOVERNOR_GEAR_SET_BONUSES) as number[];
 const [plans,setPlans]=useState<any>(()=>Object.fromEntries(GOVERNOR_GEAR_SLOTS.map(x=>[x.key,{current:0,target:0}])));
 const savedGear=useRecords(activeAccount?.id,"governor_gear");const [loadedGearAccount,setLoadedGearAccount]=useState<string|null>(null);
 useEffect(()=>{if(!activeAccount||!savedGear.isSuccess)return;const record=(savedGear.data??[]).find(r=>r.record_name==="Governor Gear Plan");const saved=(record?.data as any)??{};const pieces=saved.pieces;setPlans(Object.fromEntries(GOVERNOR_GEAR_SLOTS.map(x=>{const p=pieces?.[x.key]??{current:0,target:0};const current=Math.max(0,Math.min(186,Number(p.current)||0));return [x.key,{current,target:Math.max(current,Math.min(186,Number(p.target)||0))}]})));setEvent(saved.event==="officer"?"officer_type2":(["hog","kvk","sg","brawl","officer_type1","officer_type2","armament"].includes(saved.event)?saved.event:"hog"));setOwned({satin:String(saved.inventory?.satin??0),threads:String(saved.inventory?.threads??0),vision:String(saved.inventory?.vision??0)});setLoadedGearAccount(activeAccount.id);},[activeAccount?.id,savedGear.data,savedGear.isSuccess]);
 const [event,setEvent]=useState<"hog"|"kvk"|"sg"|"brawl"|"officer_type1"|"officer_type2"|"armament">("hog");
 const [owned,setOwned]=useState({satin:"0",threads:"0",vision:"0"});
 const nf=(v:number)=>Math.round(v).toLocaleString();
 const updatePlan=(key:string,field:"current"|"target",value:string)=>setPlans((p:any)=>({...p,[key]:{...p[key],[field]:Math.max(0,Math.min(186,Number(value)||0))}}));
 const rows=GOVERNOR_GEAR_SLOTS.map(slot=>{const current=plans[slot.key].current,target=Math.max(current,plans[slot.key].target);const steps=gearSteps.slice(current,target);const total=steps.reduce((a,x)=>({satin:a.satin+x.cost[0],threads:a.threads+x.cost[1],vision:a.vision+x.cost[2],score:a.score+x.cost[3],power:a.power+x.cost[4]}),{satin:0,threads:0,vision:0,score:0,power:0});const stat=(target?gearSteps[target-1].cost[5]:0)-(current?gearSteps[current-1].cost[5]:0);return {...slot,current,target,total,stat};});
 const totals=rows.reduce((a,x)=>({satin:a.satin+x.total.satin,threads:a.threads+x.total.threads,vision:a.vision+x.total.vision,score:a.score+x.total.score,power:a.power+x.total.power,stats:a.stats+x.stat}),{satin:0,threads:0,vision:0,score:0,power:0,stats:0});
 const multiplier=GEAR_EVENT_MULTIPLIERS[event];const eventPoints=totals.score*multiplier;
 const currentSetBonuses=calculateGovernorGearSetBonuses(rows.map(x=>x.current),setBonusTable);
 const targetSetBonuses=calculateGovernorGearSetBonuses(rows.map(x=>x.target),setBonusTable);
 const save=useMutation({mutationFn:async()=>{if(!activeAccount)throw Error("No active account");const payload={record_name:"Governor Gear Plan",data:{pieces:plans,event,inventory:{satin:Number(owned.satin)||0,threads:Number(owned.threads)||0,vision:Number(owned.vision)||0},updated_at:new Date().toISOString()}};const old=await supabase.from("account_records").select("id").eq("account_id",activeAccount.id).eq("category","governor_gear").eq("record_name",payload.record_name).maybeSingle();if(old.error)throw old.error;const res=old.data?await supabase.from("account_records").update({data:payload.data}).eq("id",old.data.id).eq("account_id",activeAccount.id):await supabase.from("account_records").insert({account_id:activeAccount.id,category:"governor_gear",...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"governor_gear"]});toast.success(ar?"تم حفظ الخطة في الحساب النشط":"Plan saved to active account");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 const labels=[ar?"غير مصنوع":"Not crafted",...gearSteps.map((_,i)=>governorGearStepLabel(i+1,ar))];
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"حاسبة عتاد الحاكم":"Governor Gear Calculator"}</h2><p className="text-sm text-muted">{ar?"خطط لكل قطعة بشكل مستقل، واحسب المواد والقوة ونقاط الحدث للقطع الست.":"Plan all six pieces independently and calculate materials, power and event points."}</p></div><details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-xs font-medium">{ar?"ملاحظات دقة البيانات":"Reference-data notes"}</summary><p className="mt-2 text-xs text-muted">{ar?"المسار الكامل لكل قطعة 186 خطوة. المرجع المستخدم يحسب 99,680 خيطًا مطليًا لكل قطعة؛ KingshotGuide يعرض 99,710 (فرق 30)، وKingshot Almanach يعرض إجماليات أقل. اخترنا 99,680 لأنه متوافق بين Kingshot Optimizer وKingshot Veterans. قيم الإحصائيات والقوة في Red T3–T6 أقل تأكيدًا من المراحل السابقة؛ راجع اللعبة قبل إنفاق كبير في المراحل الحمراء المتقدمة.":"Each piece has 186 purchase steps. The active reference uses 99,680 Gilded Threads per maxed piece; KingshotGuide lists 99,710 (30 more), while Kingshot Almanach reports lower totals. We use 99,680 because Kingshot Optimizer and Kingshot Veterans agree. Red T3–T6 stat and power values have weaker independent confirmation than earlier tiers; spot-check in-game before major late-Red spending."}</p></details>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"القطع الست":"Six-piece loadout"}</h3>
   {rows.map(slot=><div key={slot.key} className="grid gap-2 rounded-xl bg-panel2 p-3 sm:grid-cols-[1fr_1fr_1fr]">
    <div className="flex items-center gap-2"><div className="relative shrink-0"><img src={governorGearImage(slot.key,slot.target>slot.current?slot.target:slot.current)} onError={e=>{e.currentTarget.onerror=null;e.currentTarget.src=slot.image;}} alt={slot.name} className="h-14 w-14 rounded-lg object-contain transition-all"/>{(governorGearDetails(slot.target>slot.current?slot.target:slot.current).label||governorGearDetails(slot.target>slot.current?slot.target:slot.current).progress)&&<span className="absolute -right-1 -top-1 rounded-md border border-amber-300/50 bg-[#111827] px-1.5 py-0.5 text-[9px] font-bold leading-none text-amber-300 shadow">{governorGearDetails(slot.target>slot.current?slot.target:slot.current).label}{governorGearDetails(slot.target>slot.current?slot.target:slot.current).progress&&<span className="ml-1 text-slate-300">{governorGearDetails(slot.target>slot.current?slot.target:slot.current).progress}</span>}</span>}</div><div><b>{ar?slot.arName:slot.name}</b><p className="text-xs text-muted">{ar?({Cavalry:"الفرسان",Infantry:"المشاة",Archers:"الرماة"} as any)[slot.troop]:slot.troop}</p></div></div>
    <Field label={ar?"المستوى الحالي":"Current tier"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-2 text-sm" value={slot.current} onChange={e=>updatePlan(slot.key,"current",e.target.value)}>{labels.map((name,i)=><option key={i} value={i}>{i===0?(ar?"غير مصنوع":"Not crafted"):name}</option>)}</select></Field>
    <Field label={ar?"المستوى المستهدف":"Target tier"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-2 text-sm" value={slot.target} onChange={e=>updatePlan(slot.key,"target",e.target.value)}>{labels.map((name,i)=><option key={i} value={i} disabled={i<slot.current}>{i===0?(ar?"غير مصنوع":"Not crafted"):name}</option>)}</select></Field>
    <p className="text-xs text-muted sm:col-span-3">{ar?"التكلفة لهذه القطعة: ":"Piece cost: "}{nf(slot.total.satin)} Satin · {nf(slot.total.threads)} Threads · {nf(slot.total.vision)} Vision · {nf(slot.total.power)} Power · {slot.stat.toFixed(2)}% {ar?"زيادة إحصائيات":"stat gain"}</p>
   </div>)}
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"مكافآت طقم عتاد الحاكم":"Governor Gear set bonuses"}</h3>
   <p className="text-xs text-muted">{ar?"تُحسب المكافأة عند تطابق فئة العتاد بين القطع؛ اختلاف النجوم داخل الفئة نفسها لا يمنع التفعيل.":"Bonuses activate when pieces share the same gear tier; star levels may differ within that tier."}</p>
   <div className="grid grid-cols-2 gap-2">
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الدفاع الحالي · 3 قطع":"Current Defense · 3 pieces"}</p><b className="text-xl">{currentSetBonuses.defense}%</b><p className="text-xs text-muted">{ar?"المستهدف":"Target"}: {targetSetBonuses.defense}%</p></div>
    <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الهجوم الحالي · 6 قطع":"Current Attack · 6 pieces"}</p><b className="text-xl">{currentSetBonuses.attack}%</b><p className="text-xs text-muted">{ar?"المستهدف":"Target"}: {targetSetBonuses.attack}%</p></div>
   </div>
   <p className="text-xs text-muted">{ar?"الطقم الحالي":"Current matching tiers"}: {currentSetBonuses.defenseTier|| (ar?"لا يوجد طقم 3 قطع":"No 3-piece set")} · {currentSetBonuses.attackTier|| (ar?"لا يوجد طقم 6 قطع":"No 6-piece set")}</p>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"المخزون المتاح (اختياري)":"Inventory (optional)"}</h3>
   <div className="grid grid-cols-3 gap-2"><Field label="Satin"><Input type="number" min="0" value={owned.satin} onChange={e=>setOwned(p=>({...p,satin:e.target.value}))}/></Field><Field label="Gilded Threads"><Input type="number" min="0" value={owned.threads} onChange={e=>setOwned(p=>({...p,threads:e.target.value}))}/></Field><Field label="Artisan's Vision"><Input type="number" min="0" value={owned.vision} onChange={e=>setOwned(p=>({...p,vision:e.target.value}))}/></Field></div>
   <div className="grid grid-cols-3 gap-2 text-xs"><p>{ar?"Satin ناقص: ":"Satin short: "}<b>{nf(Math.max(0,totals.satin-(Number(owned.satin)||0)))}</b></p><p>{ar?"Threads ناقص: ":"Threads short: "}<b>{nf(Math.max(0,totals.threads-(Number(owned.threads)||0)))}</b></p><p>{ar?"Vision ناقص: ":"Vision short: "}<b>{nf(Math.max(0,totals.vision-(Number(owned.vision)||0)))}</b></p></div>
  </Card>
  <Card className="space-y-3">
   <h3 className="font-semibold">{ar?"ملخص الترقية":"Upgrade summary"}</h3>
   <Field label={ar?"الحدث":"Event"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={event} onChange={e=>setEvent(e.target.value as any)}>{(["hog","kvk","sg","brawl","officer_type1","officer_type2","armament"] as const).map(k=><option key={k} value={k}>{ar?({hog:"قاعة الحكام · اليوم 6",kvk:"مملكة القوة · يوم العتاد",sg:"أقوى حاكم · يوم العتاد",brawl:"شجار التحالف · يوم العتاد",officer_type1:"مشروع الضباط · نسخة القوات والتمائم (لا نقاط عتاد)",officer_type2:"مشروع الضباط · نسخة الأبطال والعتاد",armament:"مسابقة التسليح"} as any)[k]:({hog:"Hall of Governors · Day 6",kvk:"Kingdom of Power · Gear day",sg:"Strongest Governor · Gear day",brawl:"Alliance Brawl · Gear day",officer_type1:"Officer Project · Troop/Charm type (no gear points)",officer_type2:"Officer Project · Hero/Gear type",armament:"Armament Competition"} as any)[k]}</option>)}</select></Field>
   <div className="grid grid-cols-2 gap-2">{[[ar?"Satin":"Satin",totals.satin],[ar?"Gilded Threads":"Gilded Threads",totals.threads],[ar?"Artisan's Vision":"Artisan's Vision",totals.vision],[ar?"القوة المكتسبة":"Power gained",totals.power],[ar?"زيادة الإحصائيات لكل القطع":"Combined stat gain",totals.stats.toFixed(2)+"%"]].map(([label,value]:any)=><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{label}</p><b className="text-lg tabular-nums">{typeof value==="number"?nf(value):value}</b></div>)}</div>
   <div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"نقاط الحدث المعروفة (بدون نقاط قوة البناء؛ HoG = 1,800 نقطة لكل نقطة Governor Gear Score)":"Known event points (excludes construction power; HoG uses 1,800 per Governor Gear score point)"}</p><b className="text-2xl tabular-nums">{nf(eventPoints)}</b><p className="text-xs text-muted">{nf(totals.score)} gear score × {nf(multiplier)}</p></div>
   <p className="text-xs text-muted">{ar?"تم تقسيم مراحل عتاد الحاكم إلى خمس مشتريات لكل مستوى، فأصبح الاختيار 186 مرحلة. نقاط الحدث تقديرية وقد تختلف حسب المرحلة؛ راجع شاشة الحدث داخل اللعبة قبل الصرف.":"Governor Gear is divided into five purchases per level, giving 186 selectable stages. Event points are estimates and may vary by event stage; check the in-game event panel before spending."}</p>
   <div className="flex justify-end"><Button variant="primary" disabled={save.isPending||loadedGearAccount!==activeAccount?.id} onClick={()=>save.mutate()}>{ar?"حفظ الخطة للحساب النشط":"Save plan to active account"}</Button></div>
  </Card>
 </div>;
}

const BUILDING_COSTS:any={
 "Town Center":[
 [1,0,0,0,0,2],[2,0,180,0,0,6],[3,0,805,0,0,60],[4,0,1800,360,0,180],[5,0,7600,1500,0,600],[6,0,19000,3800,960,1800],[7,0,69000,13000,3400,3600],[8,0,120000,25000,6300,9000],[9,0,260000,52000,13000,16200],[10,0,460000,92000,23000,21600],
 [11,1300000,1300000,200000,65000,27000],[12,1600000,1600000,330000,84000,32400],[13,2300000,2300000,470000,110000,39600],[14,3100000,3100000,630000,150000,50400],[15,4600000,4600000,930000,230000,64800],[16,5900000,5900000,1100000,290000,109680],[17,9300000,9300000,1800000,480000,131040],[18,12000000,12000000,2500000,620000,157380],[19,15000000,15000000,3100000,780000,236400],[20,21000000,21000000,4300000,1000000,294600],
 [21,27000000,27000000,5400000,1300000,380340],[22,36000000,36000000,7200000,1800000,572940],[23,44000000,44000000,8900000,2200000,806400],[24,60000000,60000000,12000000,3000000,1127580],[25,81000000,81000000,16000000,4000000,1584120],[26,100000000,100000000,21000000,5200000,1818360],[27,140000000,140000000,24000000,7400000,2185980],[28,190000000,190000000,39000000,9900000,2507520],[29,240000000,240000000,49000000,12000000,2894520]
 ],
 "Academy":[
 [1,0,105,0,0,2],[2,0,160,0,0,9],[3,0,725,0,0,45],[4,0,1600,320,0,135],[5,0,6800,1300,0,270],[6,0,17000,3400,860,540],[7,0,62000,12000,3100,1080],[8,0,110000,22000,5600,1620],[9,0,230000,47000,11000,2430],[10,0,410000,82000,20000,3240],
 [11,520000,520000,100000,26000,4050],[12,670000,670000,130000,33000,4860],[13,950000,950000,190000,47000,5940],[14,1200000,1200000,250000,63000,7560],[15,1800000,1800000,370000,93000,9720],[16,2300000,2300000,470000,110000,16440],[17,3700000,3700000,740000,180000,19740],[18,5000000,5000000,1000000,250000,23700],[19,6200000,6200000,1200000,310000,35520],[20,8600000,8600000,1700000,430000,44430],
 [21,10000000,10000000,2100000,540000,57750],[22,14000000,14000000,2800000,720000,86640],[23,17000000,17000000,3500000,890000,121320],[24,24000000,24000000,4800000,1200000,169860],[25,32000000,32000000,6500000,1600000,237780],[26,42000000,42000000,8400000,2100000,273420],[27,59000000,59000000,11000000,2900000,328140],[28,79000000,79000000,15000000,3900000,377340],[29,98000000,98000000,19000000,4900000,433980]
 ],
 "Barracks":[
 [1,0,0,0,0,2],[2,0,140,0,0,9],[3,0,645,0,0,45],[4,0,1400,285,0,135],[5,0,6000,1200,0,270],[6,0,15000,3000,765,540],[7,0,55000,11000,2700,1080],[8,0,100000,20000,5000,1620],[9,0,200000,41000,10000,2430],[10,0,360000,73000,18000,3240],
 [11,460000,460000,92000,23000,4050],[12,580000,580000,110000,29000,4860],[13,830000,830000,160000,41000,5940],[14,1100000,1100000,220000,55000,7560],[15,1600000,1600000,320000,81000,9720],[16,2000000,2000000,410000,100000,16440],[17,3200000,3200000,650000,160000,19740],[18,4300000,4300000,870000,210000,23700],[19,5400000,5400000,1000000,270000,35520],[20,7500000,7500000,1500000,370000,44430],
 [21,9500000,9500000,1900000,470000,57750],[22,12000000,12000000,2500000,630000,86640],[23,15000000,15000000,3100000,780000,121320],[24,21000000,21000000,4200000,1000000,169860],[25,28000000,28000000,5700000,1400000,237780],[26,36000000,36000000,7300000,1800000,273420],[27,52000000,52000000,10000000,2600000,328140],[28,69000000,69000000,13000000,3400000,377340],[29,86000000,86000000,17000000,4300000,433980]
 ],
 "Infirmary":[
 [1,0,0,0,0,2],[2,0,100,0,0,9],[3,0,460,0,0,40],[4,0,1000,205,0,125],[5,0,4300,865,0,250],[6,0,10000,2100,545,500],[7,0,39000,7800,1900,990],[8,0,72000,14000,3600,1500],[9,0,140000,29000,7400,2250],[10,0,260000,52000,13000,3000],
 [11,320000,320000,65000,16000,3780],[12,420000,420000,84000,21000,4530],[13,590000,590000,110000,29000,5520],[14,780000,780000,150000,39000,7050],[15,1100000,1100000,230000,58000,9060],[16,1400000,1400000,290000,74000,15360],[17,2300000,2300000,460000,100000,18420],[18,3100000,3100000,620000,150000,22110],[19,3900000,3900000,780000,190000,33180],[20,5300000,5300000,1000000,260000,41460],
 [21,6800000,6800000,1300000,340000,53910],[22,9000000,9000000,1800000,450000,80880],[23,11000000,11000000,2200000,560000,113220],[24,15000000,15000000,3000000,750000,158520],[25,20000000,20000000,4000000,1000000,221940],[26,26000000,26000000,5200000,1300000,255240],[27,37000000,37000000,7400000,1800000,306240],[28,49000000,49000000,9900000,2400000,352200],[29,61000000,61000000,12000000,3000000,405060]
 ],
 "Storehouse":[
 [1,0,60,0,0,2],[2,0,90,0,0,9],[3,0,400,0,0,45],[4,0,900,180,0,135],[5,0,3800,760,0,270],[6,0,9600,1900,480,540],[7,0,34000,6900,1700,1080],[8,0,63000,12000,3100,1620],[9,0,130000,26000,6500,2430],[10,0,230000,46000,11000,3240],
 [11,290000,290000,57000,14000,4050],[12,370000,370000,74000,18000,4860],[13,520000,520000,100000,26000,5940],[14,690000,690000,130000,34000,7560],[15,1000000,1000000,200000,51000,9720],[16,1300000,1300000,260000,65000,16440],[17,2000000,2000000,400000,100000,19740],[18,2700000,2700000,550000,130000,23700],[19,3400000,3400000,690000,170000,35550],[20,4700000,4700000,940000,230000,44430],
 [21,6000000,6000000,1200000,300000,57750],[22,7900000,7900000,1500000,390000,86640],[23,9800000,9800000,1900000,490000,121320],[24,13000000,13000000,2600000,660000,169860],[25,17000000,17000000,3500000,890000,237780],[26,23000000,23000000,4600000,1100000,273420],[27,32000000,32000000,6500000,1600000,328140],[28,43000000,43000000,8700000,2100000,377340],[29,54000000,54000000,10000000,2700000,433980]
 ],
 "War Academy":[],
 "Embassy":[
 [1,0,60,0,0,2],[2,0,90,0,0,10],[3,0,400,0,0,60],[4,0,900,180,0,120],[5,0,3800,760,0,400],[6,0,9600,1900,480,800],[7,0,34000,6900,1700,1500],[8,0,63000,12000,3100,2700],[9,0,130000,26000,6500,7200],[10,0,230000,46000,11000,14220],
 [11,260000,260000,52000,13000,17820],[12,330000,330000,67000,16000,21360],[13,470000,470000,95000,23000,26100],[14,630000,630000,120000,31000,33240],[15,930000,930000,180000,46000,42720],[16,1100000,1100000,230000,59000,72420],[17,1800000,1800000,370000,93000,86880],[18,2500000,2500000,500000,120000,100800],[19,3100000,3100000,620000,150000,154800],[20,4300000,4300000,860000,210000,194400],
 [21,5400000,5400000,1000000,270000,252000],[22,7200000,7200000,1400000,360000,378000],[23,8900000,8900000,1700000,440000,518400],[24,12000000,12000000,2400000,600000,745200],[25,16000000,16000000,3200000,810000,1044000],[26,21000000,21000000,4200000,1000000,1202400],[27,29000000,29000000,5900000,1400000,1443600],[28,39000000,39000000,7900000,1900000,1659600],[29,49000000,49000000,9800000,2400000,1908000],[30,60000000,60000000,12000000,3000000,2289600]
],
 "Command Center":[
 [1,0,80,0,0,2],[2,0,125,0,0,8],[3,0,565,0,0,35],[4,0,1200,250,0,105],[5,0,5300,1000,0,215],[6,0,13000,2600,670,430],[7,0,48000,9600,2400,840],[8,0,88000,17000,4400,1290],[9,0,180000,36000,9100,1920],[10,0,320000,64000,16000,2580],
 [11,390000,390000,79000,19000,3240],[12,500000,500000,100000,25000,3840],[13,710000,710000,140000,35000,4740],[14,940000,940000,180000,47000,6000],[15,1300000,1300000,270000,69000,7740],[16,1700000,1700000,350000,89000,13140],[17,2700000,2700000,550000,130000,15780],[18,3700000,3700000,750000,180000,18960],[19,4700000,4700000,940000,230000,28440],[20,6400000,6400000,1200000,320000,35520],
 [21,8100000,8100000,1600000,400000,46200],[22,10000000,10000000,2100000,540000,69300],[23,13000000,13000000,2600000,670000,93600],[24,18000000,18000000,3600000,900000,133200],[25,24000000,24000000,4900000,1200000,187200],[26,31000000,31000000,6300000,1500000,216000],[27,44000000,44000000,8900000,2200000,262500],[28,59000000,59000000,11000000,2900000,302400],[29,73000000,73000000,14000000,3600000,347160],[30,90000000,90000000,18000000,4500000,414000]
],
 "Stable":[],
 "Range":[]
};
BUILDING_COSTS["Stable"]=BUILDING_COSTS["Barracks"].map((row:any,i:number)=>i===0?[1,0,95,0,0,2]:[...row]);
BUILDING_COSTS["Range"]=BUILDING_COSTS["Barracks"].map((row:any,i:number)=>i===0?[1,0,95,0,0,2]:[...row]);
const STABLE_RANGE_TG_STEPS:any[]=[
["30-1",23000000,23000000,4700000,1100000,59,0,90720,316180],["30-2",23000000,23000000,4700000,1100000,59,0,90720,327660],["30-3",23000000,23000000,4700000,1100000,59,0,90720,339140],["30-4",23000000,23000000,4700000,1100000,59,0,90720,350620],["TG1",23000000,23000000,4700000,1100000,59,0,90720,362100],
["TG1-1",25000000,25000000,5000000,1200000,71,0,116640,373580],["TG1-2",25000000,25000000,5000000,1200000,71,0,116640,385060],["TG1-3",25000000,25000000,5000000,1200000,71,0,116640,396540],["TG1-4",25000000,25000000,5000000,1200000,71,0,116640,408020],["TG2",25000000,25000000,5000000,1200000,71,0,116640,419500],
["TG2-1",27000000,27000000,5500000,1300000,107,0,142560,430980],["TG2-2",27000000,27000000,5500000,1300000,107,0,142560,442460],["TG2-3",27000000,27000000,5500000,1300000,107,0,142560,453940],["TG2-4",27000000,27000000,5500000,1300000,107,0,142560,465420],["TG3",27000000,27000000,5500000,1300000,107,0,142560,476900],
["TG3-1",28000000,28000000,5700000,1400000,126,0,155520,489540],["TG3-2",28000000,28000000,5700000,1400000,126,0,155520,502180],["TG3-3",28000000,28000000,5700000,1400000,126,0,155520,514820],["TG3-4",28000000,28000000,5700000,1400000,126,0,155520,527460],["TG4",28000000,28000000,5700000,1400000,126,0,155520,540100],
["TG4-1",29000000,29000000,5900000,1400000,150,0,181440,552740],["TG4-2",29000000,29000000,5900000,1400000,150,0,181440,565380],["TG4-3",29000000,29000000,5900000,1400000,150,0,181440,578020],["TG4-4",29000000,29000000,5900000,1400000,150,0,181440,590660],["TG5",29000000,29000000,5900000,1400000,150,0,181440,603300],
["TG5-1",33000000,33000000,6700000,1600000,90,4,194400,616820],["TG5-2",33000000,33000000,6700000,1600000,90,4,194400,630340],["TG5-3",33000000,33000000,6700000,1600000,90,4,194400,643860],["TG5-4",33000000,33000000,6700000,1600000,90,4,194400,657380],["TG6",33000000,33000000,6700000,1600000,45,9,194400,670900],
["TG6-1",38000000,38000000,7600000,1900000,108,6,232320,684420],["TG6-2",38000000,38000000,7600000,1900000,108,6,232320,697940],["TG6-3",38000000,38000000,7600000,1900000,108,6,232320,711460],["TG6-4",38000000,38000000,7600000,1900000,108,6,232320,724980],["TG7",38000000,38000000,7600000,1900000,54,13,232320,738500],
["TG7-1",46000000,46000000,9300000,2300000,108,9,259200,752020],["TG7-2",46000000,46000000,9300000,2300000,108,9,259200,765540],["TG7-3",46000000,46000000,9300000,2300000,108,9,259200,779060],["TG7-4",46000000,46000000,9300000,2300000,108,9,259200,792580],["TG8",46000000,46000000,9300000,2300000,54,18,259200,806100]
];
const BUILDING_POWER:any={
 "Academy":[440,836,1430,2222,3410,5192,7766,10340,12914,16654,20394,24134,30448,36762,43076,51964,60852,69740,82368,94996,107624,126566,145508,164450,183392,211222,239052,266882,294712,335170],
 "Town Center":[2000,3800,6500,10100,15500,23600,35300,47000,58700,75700,92700,109700,138400,167100,195800,236200,276600,317000,374400,431800,489200,575300,661400,747500,833600,960100,1086600,1213100,1339600,1523500],
 "Barracks":[400,760,1300,2020,3100,4720,7060,9400,11740,15140,18540,21940,27680,33420,39160,47240,55320,63400,74880,86360,97840,115060,132280,149500,166720,192020,217320,242620,267920,304700],
 "Infirmary":[300,570,975,1515,2325,3540,5295,7050,8805,11355,13905,16455,20760,25065,29370,35430,41490,47550,56160,64770,73380,86295,99210,112125,125040,144015,162990,181965,200940,228525],
 "Storehouse":[440,836,1430,2222,3410,5192,7766,10340,12914,16654,20394,24134,30448,36762,43076,51964,60852,69740,82368,94996,107624,126566,145508,164450,183392,211222,239052,266882,294712,335170],
 "Embassy":[440,836,1430,2222,3410,5192,7766,10340,12914,16654,20394,24134,30448,36762,43076,51964,60852,69740,82368,94996,107624,126566,145508,164450,183392,211222,239052,266882,294712,335170],
 "Command Center":[280,532,910,1414,2170,3304,4942,6580,8218,10598,12978,15358,19376,23394,27412,33068,38724,44380,52416,60452,68488,80542,92596,104650,116704,134414,152124,169834,187544,213290],
 "Stable":[400,760,1300,2020,3100,4720,7060,9400,11740,15140,18540,21940,27680,33420,39160,47240,55320,63400,74880,86360,97840,115060,132280,149500,166720,192020,217320,242620,267920,304700],
 "Range":[400,760,1300,2020,3100,4720,7060,9400,11740,15140,18540,21940,27680,33420,39160,47240,55320,63400,74880,86360,97840,115060,132280,149500,166720,192020,217320,242620,267920,304700]
};
const fmtBuildTime=(seconds:number)=>{const n=Math.max(0,Math.floor(seconds));const d=Math.floor(n/86400),h=Math.floor(n%86400/3600),m=Math.floor(n%3600/60);return [d?d+"d":"",h?h+"h":"",m?m+"m":""].filter(Boolean).join(" ")||"0m";};
const BUILDING_ORDER=["Town Center","Embassy","Academy","Command Center","Range","Barracks","Stable","Infirmary","Storehouse"];
const TRUEGOLD_BUILDINGS=["Town Center","Embassy","Command Center","Range","Barracks","Stable","Infirmary","War Academy"];
const BUILDING_AR:any={"Town Center":"مركز المدينة","Embassy":"السفارة","Academy":"الأكاديمية","Command Center":"مركز القيادة","Range":"ميدان الرماة","Barracks":"الثكنة","Stable":"الإسطبل","Infirmary":"المستشفى","Storehouse":"المخزن","War Academy":"أكاديمية الحرب"};
const BUILDING_IMAGES:any={"Town Center":"https://kingshotdata.com/uploads/2025/03/town-center-kingshot.webp","Barracks":"https://got-global-wiki.s3.us-west-1.amazonaws.com/wp-content/uploads/2025/10/builddes_icon_321.png","Infirmary":"https://got-global-wiki.s3.us-west-1.amazonaws.com/wp-content/uploads/2025/10/builddes_icon_324.png","Embassy":"https://kingshotdata.kr/img/buildings/embassy-kingshot.webp","Academy":"https://kingshotdata.kr/img/buildings/academy-kingshot.webp","Command Center":"https://www.kingshotguide.org/images/buildings/command-center-kingshot.webp?q=75&w=256","Range":"https://kingshotdata.kr/img/buildings/range.webp","Stable":"https://www.kingshotguide.org/images/buildings/stable-kingshot.webp?q=75&w=640","Storehouse":"https://kingshotdata.kr/img/buildings/storehouse.webp","War Academy":"https://kingshotdata.com/uploads/2025/09/war-academy-1.webp"};
const truegoldStageCount=(name:string)=>name==="War Academy"?36:40;
const truegoldStageLabel=(name:string,index:number,ar:boolean)=>{
 if(index<=0)return ar?"قبل TG1":"Before TG1";
 if(name==="War Academy"){
  if(index===1)return ar?"TG1 · خطوة البداية":"TG1 · start";
  const offset=index-2;const tier=2+Math.floor(offset/5);const step=offset%5+1;
  return `TG${tier} · ${step}/5`;
 }
 const tier=Math.floor((index-1)/5)+1;const step=((index-1)%5)+1;
 return `TG${tier} · ${step}/5`;
};
const normalizeSavedTruegoldStage=(value:any,name:string)=>{
 if(value===undefined||value===null||value==="")return "";
 if(typeof value==="number")return normalizeSavedTruegoldStage("TG"+value,name);
 const raw=String(value).trim();
 if(/^\d+$/.test(raw))return String(Math.min(truegoldStageCount(name),Math.max(0,Number(raw))));
 const match=raw.match(/^TG\s*(\d+)(?:\.(\d+))?$/i);
 if(!match)return "";
 const tier=Number(match[1]);const sub=Number(match[2]??0);
 const index=name==="War Academy"?1+(tier-1)*5+sub:tier*5+sub;
 return String(Math.min(truegoldStageCount(name),Math.max(0,index)));
};
export function BuildingsUpgradeCalculatorPage({modeOnly}:{modeOnly?:"normal"|"truegold"}={}){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const savedBuildings=useRecords(activeAccount?.id,"buildings");
 const savedMasters=useRecords(activeAccount?.id,"masters");
 const savedPets=useRecords(activeAccount?.id,"pets");
 const grayWolfRecord=(savedPets.data??[]).find(r=>r.record_name.toLowerCase()==="gray wolf");
 const grayWolfSkillLevel=Math.max(0,Math.min(5,Number((grayWolfRecord?.data as any)?.skill_level)||0));
 const panMasterRecord=(savedMasters.data??[]).find(r=>r.record_name.toLowerCase()==="pan");
 const buildingReference=useQuery({queryKey:["game-reference","building-calculators"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("dataset_key,data").in("dataset_key",["buildings","truegold_buildings","building_upgrade_steps"]);if(error)throw error;return Object.fromEntries((data??[]).map((row:any)=>[row.dataset_key,row.data]));},staleTime:300000});
 const sharedBuildingData=(buildingReference.data?.buildings??{}) as any;
 const buildingCosts=sharedBuildingData.buildings??({...BUILDING_COSTS,Stable:[],Range:[]});
 const sharedTruegoldData=(buildingReference.data?.truegold_buildings??{}) as any;
 const sharedBuildingSteps=(buildingReference.data?.building_upgrade_steps??BUILDING_UPGRADE_STEPS) as any;
 const constructionBuffs=sharedBuildingSteps.construction_buffs??{ground_works_speed_percent:10,chief_minister_speed_percent:10,high_king_speed_percent:15,kvk_preparation_speed_percent:5,construction_boost_speed_percent:5,gray_wolf_skill_speed_percent_by_level:[0,5,7,9,12,15],gray_wolf_duration_minutes:5,gray_wolf_cooldown_hours:23,double_time_reduction_percent:20,saul_resource_reduction_percent_per_level:3,saul_max_level:5,pan_master_architect_hours_by_level:[0,2,3,4,6,8],high_king_and_kvk_mutually_exclusive:true};
 const grayWolfSkillPercent=Number(constructionBuffs.gray_wolf_skill_speed_percent_by_level?.[grayWolfSkillLevel]??0);
 const chiefMinisterPercent=Number(constructionBuffs.chief_minister_speed_percent??10);
 const highKingPercent=Number(constructionBuffs.high_king_speed_percent??15);
 const stableRangeStages=sharedTruegoldData.stable_range_stage_rows??STABLE_RANGE_TG_STEPS;
 const warAcademyStages=sharedTruegoldData.war_academy_stage_rows??[];
 const [mode,setMode]=useState<"normal"|"truegold">(modeOnly??"normal");
 const [normalLevels,setNormalLevels]=useState<Record<string,string>>({});
 const [normalTargets,setNormalTargets]=useState<Record<string,string>>({});
 const [truegoldLevels,setTruegoldLevels]=useState<Record<string,string>>({});
 const [truegoldTargets,setTruegoldTargets]=useState<Record<string,string>>({});
  const [constructionSpeed,setConstructionSpeed]=useState("0");
 const [speedupUsagePercent,setSpeedupUsagePercent]=useState("100");
 const [saulLevel,setSaulLevel]=useState("0");
 const [groundWorks,setGroundWorks]=useState(false);
 const [positionBonus,setPositionBonus]=useState("0");
 const [kvkBonus,setKvkBonus]=useState(false);
 const [constructionBoost,setConstructionBoost]=useState(false);
 const [useWolfSkill,setUseWolfSkill]=useState(false);
 const [panArchitectLevel,setPanArchitectLevel]=useState("0");
 const [doubleTime,setDoubleTime]=useState(false);const [buildingKingdomDay,setBuildingKingdomDay]=useState("");
 const [loadedBuildingAccount,setLoadedBuildingAccount]=useState<string|null>(null);const hasLoaded=loadedBuildingAccount===activeAccount?.id;
 const savedRecord=(savedBuildings.data??[]).find(r=>r.record_name==="Building Upgrade Plans");
 useEffect(()=>{
  if(!activeAccount||!savedBuildings.isSuccess)return;
  const d=(savedRecord?.data??{}) as any;
  if(d.normal_levels||d.truegold_levels){
   setNormalLevels(Object.fromEntries(Object.entries(d.normal_levels??{}).map(([k,v])=>[k,String(v)])));
   setNormalTargets(Object.fromEntries(BUILDING_ORDER.map(name=>{const current=Number(d.normal_levels?.[name]||1);const savedTarget=Number(d.normal_targets?.[name]);const target=d.targets_manual===true&&Number.isFinite(savedTarget)?Math.max(current,savedTarget):current;return [name,String(target)];})));
   const migratedLevels:any={};for(const name of TRUEGOLD_BUILDINGS){const value=d.truegold_levels?.[name];const migrated=normalizeSavedTruegoldStage(value,name);if(migrated!=="")migratedLevels[name]=migrated;}
   setTruegoldLevels(migratedLevels);
   setTruegoldTargets(Object.fromEntries(TRUEGOLD_BUILDINGS.map(name=>{const current=Number(migratedLevels[name]??0);const savedTarget=Number(normalizeSavedTruegoldStage(d.truegold_targets?.[name]??migratedLevels[name]??"0",name));const target=d.targets_manual===true&&Number.isFinite(savedTarget)?Math.max(current,savedTarget):current;return [name,String(target)];})));
   setConstructionSpeed(String(Math.max(0,Number(d.construction_speed??0)||0)));setSpeedupUsagePercent(String(d.speedup_usage_percent??100));setSaulLevel(String(d.saul_level??0));
   setGroundWorks(!!d.ground_works);const legacyPosition=Number(d.position_bonus??(d.chief_minister?chiefMinisterPercent:0));setPositionBonus(String([0,chiefMinisterPercent,highKingPercent].includes(legacyPosition)?legacyPosition:0));setKvkBonus(!!d.kvk_bonus&&!(constructionBuffs.high_king_and_kvk_mutually_exclusive&&legacyPosition===highKingPercent));setConstructionBoost(!!d.construction_boost);setUseWolfSkill(!!d.use_wolf_skill);if((panMasterRecord?.data as any)?.skills?.masterArchitect==null)setPanArchitectLevel(String(Math.max(0,Math.min(5,Number(d.pan_architect_level??0)||0))));setDoubleTime(!!d.double_time);
  }else{
   const normal:any={},tg:any={};
   for(const name of BUILDING_ORDER){
    const old=(savedBuildings.data??[]).find(r=>r.record_name==="Building Upgrade Plan: "+name);
    const od=(old?.data??{}) as any;const lvl=Number(od.current_level??od.current_stage_index??0);
    if(lvl>0)normal[name]=String(Math.min(30,lvl));
   }
   for(const name of TRUEGOLD_BUILDINGS){
    const old=(savedBuildings.data??[]).find(r=>r.record_name==="Building Upgrade Plan: "+name);
    const od=(old?.data??{}) as any;const tier=Number(od.current_truegold_tier??0);
    if(tier>0)tg[name]=normalizeSavedTruegoldStage("TG"+Math.min(8,tier),name);
   }
   setNormalLevels(normal);setTruegoldLevels(tg);setNormalTargets(Object.fromEntries(BUILDING_ORDER.map(name=>[name,String(normal[name]??1)])));setTruegoldTargets(Object.fromEntries(TRUEGOLD_BUILDINGS.map(name=>[name,String(tg[name]??"0")])));
   const settings=(savedBuildings.data??[]).find(r=>r.record_name==="Building Upgrade Settings");
   const sd=(settings?.data??{}) as any;
   setConstructionSpeed(String(Math.max(0,Number(sd.construction_speed??0)||0)));setSpeedupUsagePercent(String(sd.speedup_usage_percent??100));setSaulLevel(String(sd.saul_level??0));
   setGroundWorks(!!sd.ground_works);const legacyPosition=Number(sd.position_bonus??(sd.chief_minister?chiefMinisterPercent:0));setPositionBonus(String([0,chiefMinisterPercent,highKingPercent].includes(legacyPosition)?legacyPosition:0));setKvkBonus(!!sd.kvk_bonus&&!(constructionBuffs.high_king_and_kvk_mutually_exclusive&&legacyPosition===highKingPercent));setConstructionBoost(!!sd.construction_boost);setUseWolfSkill(!!sd.use_wolf_skill);if((panMasterRecord?.data as any)?.skills?.masterArchitect==null)setPanArchitectLevel(String(Math.max(0,Math.min(5,Number(sd.pan_architect_level??0)||0))));setDoubleTime(!!sd.double_time);
  }
  setLoadedBuildingAccount(activeAccount.id);
 },[activeAccount?.id,savedBuildings.data,savedBuildings.isSuccess,savedMasters.data]);
 useEffect(()=>{if(!savedMasters.isSuccess)return;const d=(panMasterRecord?.data??{}) as any;const level=d.skills?.masterArchitect;if(level!==undefined&&level!==null)setPanArchitectLevel(String(Math.max(0,Math.min(5,Number(level)||0))));},[activeAccount?.id,savedMasters.data,savedMasters.isSuccess]);
 useEffect(()=>{setBuildingKingdomDay("");},[activeAccount?.id]);
 const panSkillSave=useMutation({mutationFn:async(level:number)=>{if(!activeAccount)throw Error("No active account");const old=panMasterRecord;const oldData=(old?.data??{}) as any;const payload={record_name:"Pan",data:{...oldData,master_name:"Pan",skills:{...(oldData.skills??{}),masterArchitect:level},updated_at:new Date().toISOString()}};const res=old?await supabase.from("account_records").update({data:payload.data}).eq("id",old.id).eq("account_id",activeAccount.id).eq("category","masters").select("id").maybeSingle():await supabase.from("account_records").insert({account_id:activeAccount.id,category:"masters",...payload}).select("id").single();if(res.error)throw res.error;if(!res.data)throw new Error("Pan skill was not saved");},onSuccess:()=>qc.invalidateQueries({queryKey:["records",activeAccount?.id,"masters"]}),onError:e=>toast.error(e.message)});
 const nf=(v:number)=>Math.round(v).toLocaleString();
 const saulReduction=Math.max(0,Math.min(Number(constructionBuffs.saul_max_level??5),Number(saulLevel)||0))*Number(constructionBuffs.saul_resource_reduction_percent_per_level??3);
 const panArchitectHours=Number(constructionBuffs.pan_master_architect_hours_by_level?.[Math.max(0,Math.min(5,Number(panArchitectLevel)||0))]??0);
 const positionSpeed=Number(positionBonus)||0;const wolfSpeed=useWolfSkill?grayWolfSkillPercent:0;const extraSpeed=(groundWorks?Number(constructionBuffs.ground_works_speed_percent??10):0)+positionSpeed+(kvkBonus?Number(constructionBuffs.kvk_preparation_speed_percent??5):0)+(constructionBoost?Number(constructionBuffs.construction_boost_speed_percent??5):0)+wolfSpeed;
 const totalSpeed=Math.max(0,Number(constructionSpeed)||0)+extraSpeed;const doubleTimeMultiplier=doubleTime?1-Number(constructionBuffs.double_time_reduction_percent??20)/100:1;
 const resourceKeys=["bread","wood","stone","iron","gold","tempered","time","power"];
 const resourceNames:any={bread:ar?"الطعام":"Bread",wood:ar?"الخشب":"Wood",stone:ar?"الحجر":"Stone",iron:ar?"الحديد":"Iron",gold:ar?"الذهب الحقيقي":"Truegold",tempered:ar?"الذهب المعالج":"Tempered TG",time:ar?"وقت البناء":"Build time",power:ar?"القوة":"Power"};
 const normalRows=(name:string)=>{
  const sourced=sharedBuildingSteps.normal_buildings?.[name];
  if(Array.isArray(sourced)&&sourced.length){
   return sourced.map((r:any)=>({level:Number(r.level),bread:r.bread,wood:r.wood,stone:r.stone,iron:r.iron,time:r.time_seconds,power:typeof r.power==="number"?r.power:BUILDING_POWER[name]?.[Number(r.level)-1]??null})).sort((a:any,b:any)=>a.level-b.level);
  }
  const raw=buildingCosts[name]??[];
  if(!raw.length)return [];
  const rows=raw.map((r:any)=>({level:Number(r[0]),bread:r[1],wood:r[2],stone:r[3],iron:r[4],time:r[5],power:BUILDING_POWER[name]?.[Number(r[0])-1]??null}));
  if(!rows.some((r:any)=>r.level===30)){
   const v: any=({"Town Center":[300000000,300000000,60000000,15000000,3472020],"Academy":[120000000,120000000,24000000,6000000,578400],"Infirmary":[75000000,75000000,15000000,3700000,486060],"Range":[100000000,100000000,21000000,5200000,578400]} as any)[name];
   rows.push({level:30,bread:v?.[0]??null,wood:v?.[1]??null,stone:v?.[2]??null,iron:v?.[3]??null,time:v?.[4]??null,power:BUILDING_POWER[name]?.[29]??null});
  }
  return rows.sort((a:any,b:any)=>a.level-b.level);
 };
 const applyBonuses=(out:any)=>{
  for(const key of ["bread","wood","stone","iron"])out[key].value*=1-saulReduction/100;
  if(totalSpeed>0)out.time.value/=1+totalSpeed/100;
  return out;
 };
 const calculateNormal=(name:string)=>{
  const current=Number(normalLevels[name]??"");const target=Number(normalTargets[name]||normalLevels[name]||"1");
  if(!Number.isInteger(current)||current<1||current>30||!Number.isInteger(target)||target<current||target>30)return null;
  const rows=normalRows(name).filter((r:any)=>r.level>current&&r.level<=target);
  const out:any={};for(const key of ["bread","wood","stone","iron","time"]){
   const values=rows.map((r:any)=>r[key]);out[key]={value:values.reduce((s:number,v:any)=>s+(typeof v==="number"?v:0),0),incomplete:values.some((v:any)=>typeof v!=="number")};
  }
  const allRows=normalRows(name);const currentPower=Number(allRows.find((r:any)=>r.level===current)?.power??0);const targetPower=Number(allRows.find((r:any)=>r.level===target)?.power??currentPower);out.power={value:Math.max(0,targetPower-currentPower),incomplete:rows.some((r:any)=>typeof r.power!=="number")};
  out.from=current;out.to=target;out.steps=rows.length;applyBonuses(out);out.time.value=rows.reduce((sum:number,r:any)=>sum+Math.max(0,(Number(r.time)||0)/(1+totalSpeed/100)*doubleTimeMultiplier-panArchitectHours*3600),0);return out;
 };
 const getStageRows=(name:string)=>{
  const sourced=sharedBuildingSteps.truegold_buildings?.[name];
  if(Array.isArray(sourced)&&sourced.length){
   return sourced.map((r:any)=>({stage_index:Number(r.stage_index),label:String(r.stage_index),bread:r.bread,wood:r.wood,stone:r.stone,iron:r.iron,gold:r.truegold,tempered:r.tempered,time:r.time_seconds,power:r.power,requirements:r.requirements,temperedAlternatives:r.tempered_alternatives??[]}));
  }
  const legacy=name==="War Academy"?warAcademyStages:(name==="Stable"||name==="Range")?stableRangeStages:[];
  return (legacy??[]).map((r:any,i:number)=>({stage_index:i+1,label:String(i+1),bread:r[1],wood:r[2],stone:r[3],iron:r[4],gold:r[5],tempered:r[6],time:r[7],requirements:null,temperedAlternatives:[]}));
 };
 const calculateTruegold=(name:string)=>{
  const current=String(truegoldLevels[name]??"");const stageRows=getStageRows(name);
  const target=String(truegoldTargets[name]||current||"0");
  if(current==="")return null;
  const currentIndex=Number(current);const targetIndex=Number(target);
  if(!Number.isInteger(currentIndex)||!Number.isInteger(targetIndex)||currentIndex<0||targetIndex<currentIndex||targetIndex>stageRows.length)return null;
  const rows=stageRows.filter((r:any)=>r.stage_index>currentIndex&&r.stage_index<=targetIndex);
  const out:any={};for(const key of resourceKeys.filter((key:string)=>key!=="power")){const values=rows.map((r:any)=>r[key]);out[key]={value:values.reduce((sum:number,v:any)=>sum+(typeof v==="number"?v:0),0),incomplete:values.some((v:any)=>typeof v!=="number")};}
  const basePower=name==="War Academy"?0:Number(BUILDING_POWER[name]?.[29]??0);const powerAt=(index:number)=>Math.max(basePower,...stageRows.filter((r:any)=>r.stage_index<=index&&typeof r.power==="number").map((r:any)=>Number(r.power)));out.power={value:Math.max(0,powerAt(targetIndex)-powerAt(currentIndex)),incomplete:rows.some((r:any)=>typeof r.power!=="number")};
  out.from=current;out.to=target;out.steps=rows.length;out.note=name==="War Academy"&&sharedBuildingSteps.validation?.war_academy_truegold_conflict?.resolved!==true?(ar?"تكاليف أكاديمية الحرب غير محسومة بين المراجع؛ تحقق داخل اللعبة قبل الصرف.":"War Academy costs are not reconciled across references; verify in-game before spending."):name==="Command Center"&&sharedBuildingSteps.validation?.command_center_tempered_conflict?.resolved!==true?(ar?"اختلاف غير محسوم بين مراجع تكلفة الذهب المعالج؛ راجع معاينة اللعبة قبل الصرف.":"Unresolved reference conflict for Tempered Truegold; confirm the in-game preview before spending."): "";
  applyBonuses(out);out.time.value=rows.reduce((sum:number,r:any)=>sum+Math.max(0,(Number(r.time)||0)/(1+totalSpeed/100)*doubleTimeMultiplier-panArchitectHours*3600),0);return out;
 };
 const normalResults=BUILDING_ORDER.map(name=>({name,result:calculateNormal(name)})).filter(x=>x.result);
 const truegoldResults=TRUEGOLD_BUILDINGS.map(name=>({name,result:calculateTruegold(name)})).filter(x=>x.result);
 const aggregate=(items:any[],keys:string[])=>{
  const out:any={};for(const key of keys){out[key]={value:items.reduce((s,x)=>s+(x.result[key]?.value??0),0),incomplete:items.some(x=>x.result[key]?.incomplete)};}return out;
 };
 const normalTotal=aggregate(normalResults,["bread","wood","stone","iron","time","power"]);
 const truegoldTotal=aggregate(truegoldResults,resourceKeys);
 const eventRates:any={hog30:{gold:100000,tempered:1500000,minute:1500,power:30},hog45:{gold:100000,tempered:1500000,minute:1500,power:45},sg:{gold:2000,tempered:30000,minute:30,power:0},kvk:{gold:2000,tempered:30000,minute:30,power:0},brawl:{gold:1250,tempered:18750,minute:18,power:0},armament:{gold:100,tempered:1500,minute:1,power:0}};
 const plannedTruegold=Number(truegoldTotal.gold?.value??0),plannedTempered=Number(truegoldTotal.tempered?.value??0);
 const plannedSpeedupMinutes=(Number(normalTotal.time?.value??0)+Number(truegoldTotal.time?.value??0))/60*Math.max(0,Math.min(100,Number(speedupUsagePercent)||0))/100;
 const plannedConstructionPower=Number(normalTotal.power?.value??0)+Number(truegoldTotal.power?.value??0);const constructionPowerIncomplete=!!(normalTotal.power?.incomplete||truegoldTotal.power?.incomplete);
 const temperedEligible=buildingKingdomDay.trim()!==""&&Number(buildingKingdomDay)>=323;const eventPointRows=Object.entries(eventRates).map(([key,rates]:any)=>{const temperedPoints=temperedEligible?plannedTempered*rates.tempered:0;return {key,points:Math.round(plannedTruegold*rates.gold+temperedPoints+plannedSpeedupMinutes*rates.minute+plannedConstructionPower*rates.power),goldPoints:plannedTruegold*rates.gold,temperedPoints,speedupPoints:plannedSpeedupMinutes*rates.minute,powerPoints:plannedConstructionPower*rates.power,powerIncomplete:constructionPowerIncomplete};});
 const save=useMutation({mutationFn:async(completed?:{normalLevels?:Record<string,string>;normalTargets?:Record<string,string>;truegoldLevels?:Record<string,string>;truegoldTargets?:Record<string,string>})=>{
  if(!activeAccount)throw Error("No active account");
  const payload={record_name:"Building Upgrade Plans",data:{normal_levels:completed?.normalLevels??normalLevels,normal_targets:completed?.normalTargets??normalTargets,truegold_levels:completed?.truegoldLevels??truegoldLevels,truegold_targets:completed?.truegoldTargets??truegoldTargets,targets_manual:true,construction_speed:Math.max(0,Number(constructionSpeed)||0),speedup_usage_percent:Math.max(0,Math.min(100,Number(speedupUsagePercent)||0)),saul_level:Number(saulLevel)||0,ground_works:groundWorks,position_bonus:positionSpeed,kvk_bonus:kvkBonus,construction_boost:constructionBoost,use_wolf_skill:useWolfSkill,pan_architect_level:Number(panArchitectLevel)||0,double_time:doubleTime,updated_at:new Date().toISOString()}};
  const existing=(savedBuildings.data??[]).find(r=>r.record_name===payload.record_name);
  if(existing){
   const {data,error}=await supabase.from("account_records").update({data:payload.data,updated_at:new Date().toISOString()}).eq("id",existing.id).eq("account_id",activeAccount.id).eq("category","buildings").select("id").maybeSingle();
   if(error)throw error;if(!data)throw new Error(ar?"لم يتم تحديث السجل. تحقق من صلاحيات الحساب ثم حاول مجددًا.":"No record was updated. Check account permissions and try again.");
  }else{
   const {data,error}=await supabase.from("account_records").insert({account_id:activeAccount.id,category:"buildings",...payload}).select("id").single();
   if(error)throw error;if(!data)throw new Error("Save did not return a record.");
  }
 },onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"buildings"]});toast.success(ar?"تم حفظ المستويات الحالية للمباني والذهب الحقيقي":"Current building and Truegold levels saved");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 const valueText=(key:string,entry:any)=>{if(!entry)return "—";const value=key==="time"?fmtBuildTime(entry.value):nf(entry.value);return value+(entry.incomplete?(ar?" · بيانات غير مكتملة":" · incomplete data"):"");};
 const resultGrid=(result:any,keys:string[])=><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{keys.map(key=><div key={key} className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{resourceNames[key]}</p><b className="text-sm tabular-nums">{valueText(key,result[key])}</b></div>)}</div>;
 const image=(name:string)=><img src={BUILDING_IMAGES[name]} alt={name} className="h-12 w-12 rounded-xl bg-panel2 object-contain p-1" loading="lazy"/>;
 const saveButton=<Button variant="primary" disabled={save.isPending||!hasLoaded} onClick={()=>save.mutate()}>{save.isPending?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ المستويات الحالية":"Save current levels")}</Button>;
 const stageOptionsFor=(name:string)=>Array.from({length:getStageRows(name).length+1},(_,i)=>String(i));
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?(mode==="normal"?"حاسبة إجمالي المباني":"حاسبة إجمالي الذهب الحقيقي"):(mode==="normal"?"Combined Building Calculator":"Combined Truegold Calculator")}</h2><p className="text-sm text-muted">{ar?"حدد من أي مستوى إلى أي مستوى لكل مبنى. كل التكاليف تُجمع في الإجمالي الموحد بالأعلى، وتفاصيل كل مبنى مخفية ويمكن فتحها عند الحاجة. مراحل TG الخمس متاحة للاختيار لكل مبنى حتى لو لم تكن كلها شرطًا للترقية التالية.":"Set a from/to range for each building. All costs are combined in the total above; individual breakdowns are hidden and expandable. All five TG stages remain selectable whether or not each is a prerequisite for the next upgrade."}</p>{mode==="normal"?<details className="mt-2 rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"معلومات إضافية":"Additional information"}</summary><p className="mt-2 text-xs text-amber-300">{ar?"جميع المباني العادية التسعة لها 30 مستوى متقاطعة التحقق، بما فيها المستشفى.":"All nine normal building paths have 30 cross-checked levels each, including the Infirmary."}</p></details>:<details className="mt-2 rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"معلومات إضافية":"Additional information"}</summary><p className="mt-2 text-xs text-amber-300">{ar?"تكاليف TG حتى TG8 جُمعت من 316 خطوة: 29,927 ذهبًا حقيقيًا و904 ذهب معالج، ومتطابقة مع Kingshot.net وKingshotApp وKingshotCommand. مركز القيادة: 4 عند TG6 و6 عند TG7؛ البديل القديم 5 و7 تم حسمه لصالح 4 و6. أكاديمية الحرب: 3,647 TG و116 معالجًا عبر 36 خطوة؛ رقم 150 في GameDataBook هو تكلفة خطوة واحدة وليس إجمالي TG5. بعض قيم القوة غير متاحة.":"TG costs through TG8 are summed from 316 stages: 29,927 Truegold and 904 Tempered, matching Kingshot.net, KingshotApp and KingshotCommand. Command Center: 4 at TG6 and 6 at TG7; the older 5/7 alternative is resolved in favor of 4/6. War Academy: 3,647 TG and 116 Tempered across 36 stages; GameDataBook’s 150 is a single-stage cost, not the TG5 total. Some building power values remain unavailable."}</p></details>}</div>
  <details className="rounded-xl border border-line p-3">
   <summary className="cursor-pointer text-sm font-medium">{ar?"إعدادات السرعة والتخفيض":"Speed and discount settings"}</summary>
   <div className="mt-3 grid gap-3 sm:grid-cols-2">
    <Field label={ar?"سرعة البناء من Bonus Overview (%)":"Construction speed from Bonus Overview (%)"}><Input type="number" min="0" value={constructionSpeed} onChange={e=>setConstructionSpeed(String(Math.max(0,Number(e.target.value)||0)))} placeholder="0"/><p className="mt-1 text-[10px] text-muted">{ar?"أدخل إجمالي السرعة الظاهر في اللعبة. لا تفعّل أي إضافة محسوبة بالفعل داخل الرقم.":"Enter the in-game total. Do not enable any add-on that is already included in this number."}</p></Field>
    <Field label={ar?"نسبة وقت البناء التي ستغطيها بالتسريعات (%)":"Share of build time covered by speedups (%)"}><Input type="number" min="0" max="100" value={speedupUsagePercent} onChange={e=>setSpeedupUsagePercent(String(Math.max(0,Math.min(100,Number(e.target.value)||0))))} placeholder="100"/></Field>
    <Field label={ar?"بان — المتخصص (مرتبط بقسم الماسترز)":"Pan — Master Architect (linked to Masters)"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={panArchitectLevel} onChange={e=>{setPanArchitectLevel(e.target.value);panSkillSave.mutate(Number(e.target.value));}}>{[0,1,2,3,4,5].map(v=><option key={v} value={v}>{v===0?(ar?"غير مفعلة":"Off"):"Lv. "+v+" · "+[0,2,3,4,6,8][v]+(ar?" ساعات":" hours")}</option>)}</select></Field>
    <Field label={ar?"مستوى مهارة شاول":"Saul skill level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={saulLevel} onChange={e=>setSaulLevel(e.target.value)}>{[0,1,2,3,4,5].map(v=><option key={v} value={v}>{v===0?(ar?"غير مفعلة":"Off"):"Lv. "+v+" · "+v*3+"%"}</option>)}</select></Field>
    <Field label={ar?"منصب Chief Minister / High King":"Chief Minister / High King position"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={positionBonus} onChange={e=>{setPositionBonus(e.target.value);if(constructionBuffs.high_king_and_kvk_mutually_exclusive&&e.target.value===String(highKingPercent))setKvkBonus(false);}}><option value="0">{ar?"غير مفعّل":"Off"}</option><option value={String(chiefMinisterPercent)}>Chief Minister · +{chiefMinisterPercent}%</option><option value={String(highKingPercent)}>High King · +{highKingPercent}%</option></select></Field>
    <label className="flex items-center gap-2 rounded-xl bg-panel2 p-3 text-sm"><input type="checkbox" checked={groundWorks} onChange={e=>setGroundWorks(e.target.checked)}/>{ar?"Ground Works +"+Number(constructionBuffs.ground_works_speed_percent??10)+"%":"Ground Works +"+Number(constructionBuffs.ground_works_speed_percent??10)+"%"}</label>
    <label className="flex items-center gap-2 rounded-xl bg-panel2 p-3 text-sm"><input type="checkbox" checked={kvkBonus} disabled={constructionBuffs.high_king_and_kvk_mutually_exclusive&&positionBonus===String(highKingPercent)} onChange={e=>setKvkBonus(e.target.checked)}/>{ar?"مكافأة استعداد KvK +"+Number(constructionBuffs.kvk_preparation_speed_percent??5)+"% (لا تتجمع مع High King)":"KvK preparation bonus +"+Number(constructionBuffs.kvk_preparation_speed_percent??5)+"% (does not stack with High King)"}</label>
    <label className="flex items-center gap-2 rounded-xl bg-panel2 p-3 text-sm"><input type="checkbox" checked={constructionBoost} onChange={e=>setConstructionBoost(e.target.checked)}/>{ar?"Construction Boost +"+Number(constructionBuffs.construction_boost_speed_percent??5)+"%":"Construction Boost +"+Number(constructionBuffs.construction_boost_speed_percent??5)+"%"}</label>
    <label className="flex items-center gap-2 rounded-xl bg-panel2 p-3 text-sm"><input type="checkbox" checked={useWolfSkill} disabled={grayWolfSkillPercent===0} onChange={e=>setUseWolfSkill(e.target.checked)}/>{ar?"مهارة Gray Wolf من بيانات الحيوانات: Lv."+grayWolfSkillLevel+" · +"+grayWolfSkillPercent+"% (5 دقائق)":"Gray Wolf skill from saved Pets: Lv."+grayWolfSkillLevel+" · +"+grayWolfSkillPercent+"% (5 minutes)"}</label><p className="sm:col-span-2 text-[10px] text-muted">{ar?"تأثير Wolf مدته "+Number(constructionBuffs.gray_wolf_duration_minutes??5)+" دقائق وتبريده "+Number(constructionBuffs.gray_wolf_cooldown_hours??23)+" ساعة؛ الحساب يفترض تفعيله عند بدء كل ترقية مخططة. مع طوابير بناء متزامنة، لا تطبّقه إلا على ترقية واحدة لكل فترة تبريد. كل الإضافات هنا تُضاف فوق سرعة Bonus Overview، فلا تفعّل ما هو محسوب بالفعل.":"Wolf lasts "+Number(constructionBuffs.gray_wolf_duration_minutes??5)+" minutes with a "+Number(constructionBuffs.gray_wolf_cooldown_hours??23)+"-hour cooldown; this estimate assumes activation when each planned upgrade starts. For simultaneous build queues, apply it to only one upgrade per cooldown. All selected modifiers are added on top of Bonus Overview, so do not double-count active bonuses."}</p>
    <label className="flex items-center gap-2 rounded-xl bg-panel2 p-3 text-sm"><input type="checkbox" checked={doubleTime} onChange={e=>setDoubleTime(e.target.checked)}/>{ar?"مرسوم Double Time: خصم "+Number(constructionBuffs.double_time_reduction_percent??20)+"% من الوقت بعد السرعة":"Double Time decree: "+Number(constructionBuffs.double_time_reduction_percent??20)+"% time reduction after speed bonuses"}</label>
   </div>
    <p className="mt-2 text-xs text-muted">{ar?"شاول: تخفيض الموارد "+saulReduction+"% · المنصب "+positionSpeed+"% · Ground Works: "+(groundWorks?Number(constructionBuffs.ground_works_speed_percent??10)+"%":"غير مفعّل")+" · KvK: "+(kvkBonus?Number(constructionBuffs.kvk_preparation_speed_percent??5)+"%":"غير مفعّل")+" · Construction Boost: "+(constructionBoost?Number(constructionBuffs.construction_boost_speed_percent??5)+"%":"غير مفعّل")+" · Wolf: "+(useWolfSkill?wolfSpeed+"%":"غير مفعّل")+" · السرعة الإضافية "+extraSpeed+"% · الإجمالي "+totalSpeed+"% · Double Time: "+(doubleTime?"خصم "+Number(constructionBuffs.double_time_reduction_percent??20)+"% من الوقت":"غير مفعّل")+".":"Saul resource discount: "+saulReduction+"% · position: "+positionSpeed+"% · Ground Works: "+(groundWorks?Number(constructionBuffs.ground_works_speed_percent??10)+"%":"off")+" · KvK: "+(kvkBonus?Number(constructionBuffs.kvk_preparation_speed_percent??5)+"%":"off")+" · Construction Boost: "+(constructionBoost?Number(constructionBuffs.construction_boost_speed_percent??5)+"%":"off")+" · Wolf: "+(useWolfSkill?wolfSpeed+"%":"off")+" · total extra speed: "+extraSpeed+"% · total speed: "+totalSpeed+"% · Double Time: "+(doubleTime?"−"+Number(constructionBuffs.double_time_reduction_percent??20)+"% time":"off")+"."}</p>
  </details>
  {!modeOnly&&<div className="grid grid-cols-2 gap-2"><Button variant={mode==="normal"?"primary":"secondary"} onClick={()=>setMode("normal")}>{ar?"المباني 1–30":"Buildings 1–30"}</Button><Button variant={mode==="truegold"?"primary":"secondary"} onClick={()=>setMode("truegold")}>{ar?"حاسبة الذهب الحقيقي":"Truegold"}</Button></div>}
  {mode==="normal"?<div className="space-y-3">   <div className="grid gap-3 md:grid-cols-2">{BUILDING_ORDER.map(name=>{const result=calculateNormal(name);const rows=normalRows(name);const hasData=rows.length>0;return <Card key={name} className="space-y-3"><div className="flex items-center gap-3">{image(name)}<div className="min-w-0"><b>{ar?BUILDING_AR[name]:name}</b><p className="text-xs text-muted">{ar?"الحد الأقصى: 30":"Maximum: 30"}</p></div></div><div className="grid grid-cols-2 gap-2"><Field label={ar?"من المستوى":"From level"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={normalLevels[name]??""} onChange={e=>{const value=e.target.value;setNormalLevels(p=>({...p,[name]:value}));if(value)setNormalTargets(p=>({...p,[name]:String(Math.max(Number(p[name]??value),Number(value)))}));}}><option value="">{ar?"غير محدد":"Not set"}</option>{Array.from({length:30},(_,i)=>i+1).map(v=><option key={v} value={v}>{v}</option>)}</select></Field><Field label={ar?"إلى المستوى":"To level"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={normalTargets[name]||normalLevels[name]||"1"} onChange={e=>setNormalTargets(p=>({...p,[name]:e.target.value}))}>{Array.from({length:30},(_,i)=>i+1).filter(v=>v>=Number(normalLevels[name]||1)).map(v=><option key={v} value={v}>{v}</option>)}</select></Field></div>{!hasData?<p className="text-xs text-warning">{ar?"بعض قيم هذا المبنى غير متاحة.":"Some building values are unavailable."}</p>:result?<details className="rounded-lg border border-line p-2"><summary className="cursor-pointer text-xs font-medium">{ar?"تفاصيل تكلفة المبنى":"Building cost details"}</summary><div className="mt-2 space-y-2"><div className="flex items-center justify-between text-xs"><span>{ar?"من "+result.from+" إلى "+result.to:"Level "+result.from+" → "+result.to}</span><Badge>{result.steps} {ar?"ترقية":"upgrades"}</Badge></div>{resultGrid(result,["bread","wood","stone","iron","time","power"])}</div></details>:<p className="text-xs text-muted">{ar?"حدد المستوى الحالي لإضافته للإجمالي.":"Select a current level to include it in the total."}</p>}{result&&result.steps>0&&<Button size="sm" variant="secondary" className="w-full" onClick={()=>{const nextLevels={...normalLevels,[name]:String(result.to)};const nextTargets={...normalTargets,[name]:String(result.to)};setNormalLevels(nextLevels);setNormalTargets(nextTargets);save.mutate({normalLevels:nextLevels,normalTargets:nextTargets});}}>{ar?"تمت الترقية — إزالة من الحاسبة":"Completed — remove from calculator"}</Button>}</Card>})}</div>
  </div>:<div className="space-y-3">
   <div className="grid gap-3 md:grid-cols-2">{TRUEGOLD_BUILDINGS.map(name=>{const result=calculateTruegold(name);const current=truegoldLevels[name]??"";return <Card key={name} className="space-y-3"><div className="flex items-center gap-3">{image(name)}<div className="min-w-0"><b>{ar?BUILDING_AR[name]:name}</b><p className="text-xs text-muted">{ar?"الحد الأقصى: TG8 · "+getStageRows(name).length+" خطوة":"Maximum: TG8 · "+getStageRows(name).length+" steps"}</p></div></div><div className="grid grid-cols-2 gap-2"><Field label={ar?"من المرحلة":"From stage"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={current} onChange={e=>{const value=e.target.value;setTruegoldLevels(p=>({...p,[name]:value}));setTruegoldTargets(p=>({...p,[name]:String(Math.max(Number(p[name]??value),Number(value)))}));}}><option value="">{ar?"غير محدد":"Not set"}</option>{stageOptionsFor(name).map(v=><option key={v} value={v}>{truegoldStageLabel(name,Number(v),ar)}</option>)}</select></Field><Field label={ar?"إلى المرحلة":"To stage"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3 text-sm" value={truegoldTargets[name]||current||"0"} onChange={e=>setTruegoldTargets(p=>({...p,[name]:e.target.value}))}>{stageOptionsFor(name).filter(v=>Number(v)>=Number(current||0)).map(v=><option key={v} value={v}>{truegoldStageLabel(name,Number(v),ar)}</option>)}</select></Field></div>{result?<details className="rounded-lg border border-line p-2"><summary className="cursor-pointer text-xs font-medium">{ar?"تفاصيل تكلفة المراحل":"Stage cost details"}</summary><div className="mt-2 space-y-2"><div className="flex items-center justify-between text-xs"><span>{ar?"من "+truegoldStageLabel(name,Number(result.from),true)+" إلى "+truegoldStageLabel(name,Number(result.to),true):truegoldStageLabel(name,Number(result.from),false)+" → "+truegoldStageLabel(name,Number(result.to),false)}</span><Badge>{result.steps} {ar?"مرحلة":"stages"}</Badge></div>{resultGrid(result,resourceKeys)}{result.note&&<details className="mt-2 rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"ملاحظة إضافية":"Additional note"}</summary><p className="mt-2 text-xs text-warning">{result.note}</p></details>}</div></details>:<p className="text-xs text-muted">{ar?"حدد مرحلة TG الحالية لإضافتها للإجمالي.":"Select a current TG stage to include it in the total."}</p>}{result&&result.steps>0&&<Button size="sm" variant="secondary" className="w-full" onClick={()=>{const nextLevels={...truegoldLevels,[name]:String(result.to)};const nextTargets={...truegoldTargets,[name]:String(result.to)};setTruegoldLevels(nextLevels);setTruegoldTargets(nextTargets);save.mutate({truegoldLevels:nextLevels,truegoldTargets:nextTargets});}}>{ar?"تم الإنجاز — إزالة من الحاسبة":"Completed — remove from calculator"}</Button>}</Card>})}</div>
  </div>}
  <Card className="space-y-3"><div><h3 className="font-semibold">{ar?"نقاط كل حدث":"Points by event"}</h3><Field label={ar?"عمر المملكة بالأيام (لفتح نقاط الذهب المعالج)":"Kingdom age in days (for Tempered Truegold points)"}><Input type="number" min="1" value={buildingKingdomDay} onChange={e=>setBuildingKingdomDay(e.target.value)} placeholder={ar?"مثال: 973":"e.g. 973"}/></Field>{plannedTempered>0&&!temperedEligible&&<p className="text-xs text-amber-300">{ar?"نقاط الذهب المعالج غير محسوبة قبل يوم المملكة 323 أو بدون تحديد العمر.":"Tempered Truegold points are excluded before kingdom day 323 or when age is unknown."}</p>}<p className="text-xs text-muted">{ar?"الإجمالي محسوب من كل المباني والمراحل المحددة في الحاسبتين.":"Totals include every building and stage selected in both calculators."}</p><p className="text-xs text-muted">{ar?"نقاط الأحداث محسوبة حسب معدلات مرجعية متقاطعة، لكن قوة بعض ترقيات مركز القيادة غير متاحة. راجع المرحلة النشطة داخل اللعبة.":"Event rates are cross-checked, but some Command Center power values are unavailable. Confirm the active event stage in-game."}</p></div><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{eventPointRows.map(row=><div key={row.key} className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{row.key==="hog30"?(ar?"قاعة الحكام · 30/قوة":"Hall of Governors · 30/power"):row.key==="hog45"?(ar?"قاعة الحكام المبكرة · 45/قوة":"Early Hall of Governors · 45/power"):row.key==="sg"?(ar?"أقوى حاكم":"Strongest Governor"):row.key==="kvk"?"Kingdom of Power":row.key==="armament"?"Armament Competition":"Alliance Brawl"}</p><b className="text-xl tabular-nums">{nf(row.points)}</b><p className="mt-1 text-[10px] text-muted">{ar?"ذهب: ":"TG: "}{nf(row.goldPoints)} · {ar?"معالج: ":"Tempered: "}{nf(row.temperedPoints)}</p><p className="text-[10px] text-muted">{ar?"تسريعات: ":"Speedups: "}{nf(row.speedupPoints)} · {ar?"قوة: ":"Power: "}{nf(row.powerPoints)}{row.powerIncomplete?(ar?" · القوة جزئية":" · partial power"):""}</p></div>)}</div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{ar?"ذهب حقيقي مستخدم":"Truegold spent"}</p><b>{nf(plannedTruegold)}</b></div><div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{ar?"ذهب معالج":"Tempered TG"}</p><b>{nf(plannedTempered)}</b></div><div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{ar?"دقائق التسريع":"Speedup minutes"}</p><b>{nf(plannedSpeedupMinutes)}</b></div><div className="rounded-xl border border-line p-3"><p className="text-xs text-muted">{ar?"قوة المباني":"Building power"}</p><b>{nf(plannedConstructionPower)}</b></div></div><p className="text-[11px] text-muted">{ar?"النقاط تقديرية حسب القواعد المنشورة، ولا تُحتسب إلا في يوم/مرحلة الحدث التي تقبل نوع الترقية. HoG تعرض نسختي 30 و45 نقطة لكل قوة.":"Points are estimates from published scoring rules and count only during an eligible event stage. HoG shows both 30- and 45-points-per-power variants."}</p></Card>
  <Card className="space-y-2"><div className="flex items-center justify-between"><h3 className="font-semibold">{mode==="normal"?(ar?"إجمالي تكلفة المباني":"Total building cost"):(ar?"إجمالي تكلفة الذهب الحقيقي":"Total Truegold cost")}</h3><Badge>{mode==="normal"?normalResults.length+"/"+BUILDING_ORDER.length:truegoldResults.length+"/"+TRUEGOLD_BUILDINGS.length}</Badge></div>{mode==="normal"?(normalResults.length?resultGrid(normalTotal,["bread","wood","stone","iron","time","power"]):<p className="text-xs text-muted">{ar?"حدد مستوى مبنى واحد على الأقل لعرض الإجمالي.":"Select at least one building level to show the total."}</p>):(truegoldResults.length?resultGrid(truegoldTotal,resourceKeys):<p className="text-xs text-muted">{ar?"حدد مرحلة TG لمبنى واحد على الأقل لعرض الإجمالي.":"Select at least one TG stage to show the total."}</p>)}</Card>
  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"><p className="text-xs text-muted">{ar?"زر الحفظ يسجل مستواك الحالي والهدف المختار لكل مبنى.":"Save stores your current levels and selected target for each building."}</p>{saveButton}</div>
  {buildingReference.isError&&<p className="text-xs text-warning">{ar?"تعذر تحميل بيانات الحاسبة؛ بعض تفاصيل المراحل قد لا تظهر.":"Calculator data could not be loaded; some stages may be unavailable."}</p>}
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
function kingdomDateFromParts(day:string,month:string,year:string):string|null {
 const d=Number(day),m=Number(month),y=Number(year);
 if(!day||!month||!year||!Number.isInteger(d)||!Number.isInteger(m)||!Number.isInteger(y)||y<2019||y>new Date().getFullYear()||m<1||m>12||d<1||d>31)return null;
 const date=new Date(Date.UTC(y,m-1,d));const now=new Date();
 const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
 if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d||date.getTime()>today)return null;
 return date.toISOString().slice(0,10);
}
function kingdomDateFromAge(days:number):string {
 const now=new Date();
 return new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()-days)).toISOString().slice(0,10);
}
function kingdomElapsedDays(iso:string):number {
 const [y,m,d]=iso.split("-").map(Number);const now=new Date();
 return Math.floor((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(y,m-1,d))/86400000);
}
export function KingdomTimelinePage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const savedOpened=String(activeAccount?.metadata?.kingdom_opening_date??activeAccount?.metadata?.kingdom_opened_at??"");
 const [opened,setOpened]=useState(savedOpened);const [mode,setMode]=useState<"date"|"age">("date");
 const [day,setDay]=useState("");const [month,setMonth]=useState("");const [year,setYear]=useState("");const [ageDays,setAgeDays]=useState("");
 const [saving,setSaving]=useState(false);
 useEffect(()=>{
  setOpened(savedOpened);
  const [y="",m="",d=""]=savedOpened?savedOpened.split("-"):[];
  setYear(y);setMonth(m);setDay(d);setAgeDays(savedOpened?String(kingdomElapsedDays(savedOpened)):"");setMode("date");
 },[activeAccount?.id,savedOpened]);
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 const dateFromFields=kingdomDateFromParts(day,month,year);
 const ageNumber=Number(ageDays);
 const dateFromAge=ageDays!==""&&Number.isInteger(ageNumber)&&ageNumber>=0&&ageNumber<=5000?kingdomDateFromAge(ageNumber):null;
 const selectedDate=mode==="date"?dateFromFields:dateFromAge;
 const valid=!!selectedDate;
 const elapsed=opened?kingdomElapsedDays(opened):null;
 const kingdomDay=elapsed===null?null:elapsed+1;
 const save=async()=>{
  if(!selectedDate){toast.error(ar?"أدخل تاريخًا صحيحًا أو عمرًا صحيحًا بالأيام":"Enter a valid date or whole-number age in days");return;}
  setSaving(true);
  const {error}=await supabase.from("player_accounts").update({metadata:{...(activeAccount.metadata??{}),kingdom_opening_date:selectedDate}}).eq("id",activeAccount.id);
  setSaving(false);
  if(error){toast.error(error.message);return;}
  setOpened(selectedDate);
  const [y,m,d]=selectedDate.split("-");setYear(y);setMonth(m);setDay(d);setAgeDays(String(kingdomElapsedDays(selectedDate)));setMode("date");
  await qc.invalidateQueries({queryKey:["accounts"]});toast.success(ar?"تم حفظ تاريخ المملكة":"Kingdom opening date saved");
 };
 const milestoneAge=opened?kingdomElapsedDays(opened)+1:null;
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"الجدول الزمني للمملكة":"Kingdom Timeline"}</h2><p className="text-sm text-muted">{ar?"كل المواعيد محسوبة من يوم افتتاح المملكة المحددة في الحساب النشط":"All milestones are calculated from the opening date of the currently selected account's kingdom."}</p></div>
  <Card className="space-y-3">
   <div className="grid gap-3 sm:grid-cols-3">
    <div><p className="text-xs text-muted">{ar?"الحساب":"Account"}</p><b>{activeAccount.account_name}</b></div>
    <div><p className="text-xs text-muted">{ar?"رقم المملكة":"Kingdom"}</p><b>#{activeAccount.kingdom??"—"}</b></div>
    <div><p className="text-xs text-muted">{ar?"عمر المملكة":"Kingdom age"}</p><b>{elapsed===null?"—":elapsed+(ar?" يوم":" days")}</b><p className="text-[10px] text-muted">{kingdomDay===null?"":(ar?"يوم المملكة ":"Kingdom day ")+kingdomDay}</p></div>
   </div>
   <div className="space-y-3">
    <Field label={ar?"طريقة تحديد العمر":"How to set kingdom age"}>
     <select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={mode} onChange={e=>setMode(e.target.value as "date"|"age")}>
      <option value="date">{ar?"تاريخ الافتتاح":"Opening date"}</option><option value="age">{ar?"العمر بالأيام":"Age in days"}</option>
     </select>
    </Field>
    {mode==="date"?<div className="grid grid-cols-3 gap-2">
     <Field label={ar?"اليوم":"Day"}><Input inputMode="numeric" maxLength={2} placeholder="DD" value={day} onChange={e=>setDay(e.target.value.replace(/\D/g,"").slice(0,2))}/></Field>
     <Field label={ar?"الشهر":"Month"}><Input inputMode="numeric" maxLength={2} placeholder="MM" value={month} onChange={e=>setMonth(e.target.value.replace(/\D/g,"").slice(0,2))}/></Field>
     <Field label={ar?"السنة":"Year"}><Input inputMode="numeric" maxLength={4} placeholder="YYYY" value={year} onChange={e=>setYear(e.target.value.replace(/\D/g,"").slice(0,4))}/></Field>
    </div>:<Field label={ar?"عمر المملكة بالأيام":"Kingdom age in days"}><Input inputMode="numeric" value={ageDays} onChange={e=>setAgeDays(e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="300"/></Field>}
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted">{ar?"تاريخ الافتتاح المحسوب: ":"Calculated opening date: "}<b>{selectedDate??"—"}</b></p><Button variant="primary" disabled={saving||!valid||selectedDate===opened} onClick={save}>{saving?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ التاريخ":"Save date")}</Button></div>
   </div>
   <p className="text-xs text-muted">{ar?"تقدر تعرف التاريخ من مبنى النصب التذكاري، أول مهمة للمملكة. التاريخ محفوظ مع الحساب نفسه.":"Find the opening date in the Monument building's first Kingdom mission. The date is saved with this account."}</p>
  </Card>
  {!opened?<Card><p className="text-sm text-muted">{ar?"أدخل تاريخ افتتاح المملكة أو عمرها بالأيام لعرض المراحل والتواريخ المتوقعة.":"Enter the kingdom opening date or its age in days to calculate milestone dates."}</p></Card>:<div className="space-y-2">
   {KINGDOM_AGE_MILESTONES.map(x=>{const fromDate=dateAtKingdomDay(opened,x.from),toDate=dateAtKingdomDay(opened,x.to);const status=milestoneAge!==null&&milestoneAge>x.to?"done":milestoneAge!==null&&milestoneAge>=x.from?"current":"upcoming";const title=ar?({"Generation 1 heroes":"أبطال الجيل الأول","Plains fog clears":"انكشاف ضباب السهول","Generation 2 heroes":"أبطال الجيل الثاني","Fertile Land fog clears":"انكشاف ضباب الأراضي الخصبة","Alliance Resource Exchange":"تبادل موارد التحالف","First Castle Battle":"أول معركة للقلعة","Generation 1 pets":"حيوانات الجيل الأول","Age of Truegold":"عصر الذهب الحقيقي","Generation 2 pets / first KvK eligibility":"حيوانات الجيل الثاني / أهلية أول KvK","Generation 3 heroes & pets":"أبطال وحيوانات الجيل الثالث","Truegold 5":"الذهب الحقيقي 5","Generation 4 heroes & pets":"أبطال وحيوانات الجيل الرابع","War Academy":"أكاديمية الحرب","Generation 5 heroes & pets":"أبطال وحيوانات الجيل الخامس","Truegold 8":"الذهب الحقيقي 8","Generation 6 heroes & pets":"أبطال وحيوانات الجيل السادس","Generation 7 heroes & pets":"أبطال وحيوانات الجيل السابع","Advanced Truegold Research":"أبحاث الذهب الحقيقي المتقدمة","Generation 8 heroes":"أبطال الجيل الثامن"} as Record<string,string>)[x.title]:x.title;return <Card key={x.title} className="flex items-center gap-3 p-3">
    <CalendarDays className="shrink-0 text-gold" size={18}/>
    <div className="min-w-0 flex-1"><b className="text-sm">{title}</b><p className="text-xs text-muted">{ar?"يوم المملكة ":"Kingdom day "}{x.from===x.to?x.from:x.from+"–"+x.to} · {fromDate===toDate?fromDate:fromDate+" → "+toDate}</p></div>
    <Badge className={status==="done"?"border-emerald-500/30 bg-emerald-500/10 text-emerald-300":status==="current"?"border-amber-500/30 bg-amber-500/10 text-amber-300":"border-line bg-panel2 text-muted"}>{status==="done"?(ar?"مكتمل":"Passed"):status==="current"?(ar?"المرحلة الحالية":"Current window"):(ar?"قادم":"Upcoming")}</Badge>
   </Card>})}
  </div>}
  <details className="rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"معلومات عن مواعيد المراحل":"Schedule information"}</summary><p className="mt-2 text-xs text-muted">{ar?"قد تختلف مواعيد الأجيال والذهب الحقيقي وأكاديمية الحرب بين مجموعات الممالك؛ المواعيد المعروضة تقديرية.":"Hero generations, Truegold and War Academy schedules can vary by kingdom group; displayed windows are estimates."}</p></details>
 </div>;
}

export function SimpleTrackerPage({category,titleKey}:{category:string;titleKey:any}){
 const {activeAccount,language,t}=useAppContext();const qc=useQueryClient();const q=useRecords(activeAccount?.id,category);const ar=language==="ar";
 const [name,N]=useState("");const [value,V]=useState("");const [notes,NO]=useState("");const [loadedTrackerAccount,setLoadedTrackerAccount]=useState<string|null>(null);useEffect(()=>{if(!activeAccount||!q.isSuccess)return;N("");V("");NO("");setLoadedTrackerAccount(activeAccount.id);},[activeAccount?.id,q.isSuccess]);
 const rows=q.data??[];
 const save=useMutation({mutationFn:async()=>{if(!name.trim())throw Error(ar?"اكتب اسم العنصر":"Enter an item name");const old=rows.find(r=>r.record_name.toLowerCase()===name.trim().toLowerCase());const payload={record_name:name.trim(),data:{...(old?.data??{}),value:value.trim(),notes:notes.trim()}};const res=old?await supabase.from("account_records").update(payload).eq("id",old.id).eq("account_id",activeAccount!.id):await supabase.from("account_records").insert({account_id:activeAccount!.id,category,...payload});if(res.error)throw res.error;},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,category]});N("");V("");NO("");toast.success(ar?"تم الحفظ":"Saved");},onError:e=>toast.error(e.message)});
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4"><div><h2 className="text-xl font-bold">{t(titleKey)}</h2><p className="text-sm text-muted">{ar?"سجّل بياناتك الفعلية هنا؛ كل سجل مرتبط بالحساب النشط فقط.":"Record your verified in-game values. Every entry belongs to the active account."}</p></div>
 <Card className="grid gap-3 sm:grid-cols-2"><Field label={ar?"اسم العنصر":"Item name"}><Input value={name} onChange={e=>N(e.target.value)} placeholder={ar?"مثال: مشاة / مبنى / بحث":"e.g. Infantry / Building / Research"}/></Field><Field label={ar?"المستوى أو القيمة":"Level or value"}><Input value={value} onChange={e=>V(e.target.value)} placeholder={ar?"القيمة الحالية":"Current value"}/></Field><div className="sm:col-span-2"><Field label={ar?"ملاحظات (اختياري)":"Notes (optional)"}><Input value={notes} onChange={e=>NO(e.target.value)}/></Field></div><div className="sm:col-span-2 flex justify-end"><Button variant="primary" disabled={save.isPending||loadedTrackerAccount!==activeAccount?.id||!name.trim()} onClick={()=>save.mutate()}>{save.isPending?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ السجل":"Save record")}</Button></div></Card>
 {q.isLoading?<p className="text-sm text-muted">{t("loading")}</p>:rows.length?<div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{rows.map(r=><Card key={r.id}><div className="flex items-start justify-between gap-2"><b>{r.record_name}</b><Badge>{String(r.data.value??"—")}</Badge></div>{r.data.notes != null && String(r.data.notes).length > 0 && <p className="mt-2 text-xs text-muted">{String(r.data.notes)}</p>}<p className="mt-2 text-[10px] text-muted">{new Date(r.updated_at).toLocaleDateString()}</p></Card>)}</div>:<EmptyState title={ar?"لا توجد سجلات بعد":"No records yet"} detail={ar?"ابدأ بإضافة أول قيمة موثقة من اللعبة.":"Add your first verified in-game value."}/>}
 </div>;
}
