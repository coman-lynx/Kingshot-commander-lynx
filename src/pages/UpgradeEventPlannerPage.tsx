import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Card, EmptyState, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { supabase } from "../lib/supabase";

type UpgradeKey =
 | "construction_speedups" | "research_speedups" | "training_speedups"
 | "truegold" | "truegold_dust" | "tempered_truegold"
 | "forgehammers" | "widgets" | "mithril" | "gear_xp" | "master_emblems" | "master_manuscripts" | "master_learning_speedups"
 | "rare_shards" | "epic_shards" | "mythic_shards" | "roulette"
 | "pet_score" | "advanced_marks" | "common_marks"
 | "charm_score" | "governor_gear_score" | "infusion_score"
 | "construction_power" | "research_power" | "troop_power";

const FIELDS: { key: UpgradeKey; ar: string; en: string; unit?: string }[] = [
 {key:"construction_speedups",ar:"تسريعات البناء المستخدمة",en:"Construction speedups used",unit:"min"},
 {key:"research_speedups",ar:"تسريعات الأبحاث المستخدمة",en:"Research speedups used",unit:"min"},
 {key:"training_speedups",ar:"تسريعات تدريب القوات المستخدمة",en:"Troop training speedups used",unit:"min"},
 {key:"truegold",ar:"الذهب الحقيقي المستخدم في البناء",en:"Truegold spent on buildings"},
 {key:"tempered_truegold",ar:"الذهب الحقيقي المعالج",en:"Tempered Truegold used"},
 {key:"truegold_dust",ar:"غبار الذهب الحقيقي للأبحاث",en:"Truegold Dust used for research"},
 {key:"construction_power",ar:"القوة المكتسبة من البناء",en:"Power gained from construction"},
 {key:"research_power",ar:"القوة المكتسبة من الأبحاث",en:"Power gained from research"},
 {key:"troop_power",ar:"القوة المكتسبة من تدريب/ترقية القوات",en:"Power gained from troop training/promotion"},
 {key:"forgehammers",ar:"مطارق عتاد الأبطال",en:"Hero Gear Forgehammers"},
 {key:"widgets",ar:"Widgets السلاح الحصري",en:"Exclusive Gear Widgets"},
 {key:"mithril",ar:"الميثريل",en:"Mithril"},
 {key:"gear_xp",ar:"خبرة تطوير عتاد الأبطال المستهلكة",en:"Hero Gear Enhancement XP consumed",unit:"XP"},
 {key:"master_emblems",ar:"شعارات الماسترز (بدون العامة)",en:"Master Emblems (non-general)"},
 {key:"master_manuscripts",ar:"مخطوطات الماسترز",en:"Master Manuscripts"},
 {key:"master_learning_speedups",ar:"تسريعات تعلم مهارات الماسترز",en:"Master learning speedups",unit:"min"},
 {key:"rare_shards",ar:"شظايا أبطال نادرة",en:"Rare Hero Shards"},
 {key:"epic_shards",ar:"شظايا أبطال ملحمية",en:"Epic Hero Shards"},
 {key:"mythic_shards",ar:"شظايا أبطال أسطورية",en:"Mythic Hero Shards"},
 {key:"roulette",ar:"مرات عجلة الأبطال",en:"Hero Roulette spins"},
 {key:"pet_score",ar:"نقاط تطوير الحيوانات",en:"Pet advancement score"},
 {key:"advanced_marks",ar:"علامات ترويض متقدمة",en:"Advanced Taming Marks"},
 {key:"common_marks",ar:"علامات ترويض عادية",en:"Common Taming Marks"},
 {key:"charm_score",ar:"زيادة نقاط التعويذات",en:"Governor Charm score gained"},
 {key:"governor_gear_score",ar:"زيادة نقاط عتاد الحاكم",en:"Governor Gear max score gained"},
 {key:"infusion_score",ar:"نقاط Imbuement لعتاد الحاكم",en:"Governor Gear Infusion points gained"},
];

type Rates = Partial<Record<UpgradeKey, number>>;
const EVENTS: {key:string; ar:string; en:string; noteAr:string; noteEn:string; rates:Rates}[] = [
 {key:"hog30",ar:"قاعة الحكام · 30 نقطة للقوة",en:"Hall of Governors · 30 points/power",noteAr:"النسخة المعتادة؛ النقاط تُحتسب فقط في المرحلة التي تسمح بالفعل.",noteEn:"Standard scoring variant; actions score only on their eligible stage.",rates:{construction_speedups:1500,research_speedups:1500,training_speedups:1500,master_learning_speedups:1500,truegold:100000,tempered_truegold:1500000,truegold_dust:50000,master_emblems:300000,master_manuscripts:3000,construction_power:30,research_power:30,troop_power:20,forgehammers:150000,widgets:300000,mithril:1500000,rare_shards:17500,epic_shards:61000,mythic_shards:152000,roulette:400000,pet_score:2500,advanced_marks:750000,common_marks:55000,charm_score:3500,governor_gear_score:1800,infusion_score:1800}},
 {key:"hog45",ar:"قاعة الحكام المبكرة · 45 نقطة للقوة",en:"Early Hall of Governors · 45 points/power",noteAr:"استخدمها فقط إذا كانت مرحلة مملكتك تعرض 45 نقطة لكل قوة بناء/بحث.",noteEn:"Use only if your kingdom's active HoG stage shows 45 points per construction/research power.",rates:{construction_speedups:1500,research_speedups:1500,training_speedups:1500,master_learning_speedups:1500,truegold:100000,tempered_truegold:1500000,truegold_dust:50000,master_emblems:300000,master_manuscripts:3000,construction_power:45,research_power:45,troop_power:20,forgehammers:150000,widgets:300000,mithril:1500000,rare_shards:17500,epic_shards:61000,mythic_shards:152000,roulette:400000,pet_score:2500,advanced_marks:750000,common_marks:55000,charm_score:3500,governor_gear_score:1800,infusion_score:1800}},
 {key:"sg",ar:"أقوى حاكم",en:"Strongest Governor",noteAr:"تختلف الأيام حسب جدول الحدث؛ لا تستخدم الموارد خارج يومها.",noteEn:"Eligible actions vary by day; spend only during the matching stage.",rates:{construction_speedups:30,research_speedups:30,training_speedups:30,master_learning_speedups:30,truegold:2000,tempered_truegold:30000,truegold_dust:1000,master_emblems:6000,master_manuscripts:60,forgehammers:4000,widgets:8000,mithril:40000,rare_shards:350,epic_shards:1220,mythic_shards:3040,roulette:8000,pet_score:50,advanced_marks:15000,common_marks:1150,charm_score:70,governor_gear_score:36}},
 {key:"kvk",ar:"مملكة القوة · KvK",en:"Kingdom of Power · KvK",noteAr:"نقاط مرحلة الاستعداد فقط، وفي الأيام المخصصة لكل نوع ترقية.",noteEn:"Preparation-phase points only, on the days assigned to each upgrade type.",rates:{construction_speedups:30,research_speedups:30,training_speedups:30,master_learning_speedups:30,truegold:2000,tempered_truegold:30000,truegold_dust:1000,master_emblems:6000,master_manuscripts:60,forgehammers:4000,widgets:8000,mithril:40000,rare_shards:350,epic_shards:1220,mythic_shards:3040,roulette:8000,pet_score:50,advanced_marks:15000,common_marks:1150,charm_score:70,governor_gear_score:36,infusion_score:36}},
 {key:"brawl",ar:"شجار التحالف",en:"Alliance Brawl",noteAr:"تتغير المهام حسب اليوم؛ تسريعات البناء/البحث/التدريب لا تسجل إلا في أيامها.",noteEn:"Tasks vary by day; construction/research/training speedups score only on their assigned days.",rates:{construction_speedups:18,research_speedups:18,training_speedups:18,master_learning_speedups:18,truegold:1250,tempered_truegold:18750,truegold_dust:625,master_emblems:3600,master_manuscripts:36,forgehammers:1875,widgets:3750,mithril:18750,rare_shards:210,epic_shards:750,mythic_shards:1875,pet_score:30,advanced_marks:9370,common_marks:680,charm_score:45,governor_gear_score:22,infusion_score:22}},
 {key:"armament_type1",ar:"مسابقة العتاد · النسخة الأولى",en:"Armament Competition · Type 1",noteAr:"نسخة الشظايا وشعارات/مخطوطات الماسترز؛ لا تحتسب مطارق أو Widgets أو Mithril.",noteEn:"Shard and Master-resource version; no Forgehammers, Widgets or Mithril score." ,rates:{construction_speedups:1,research_speedups:1,training_speedups:1,master_learning_speedups:1,truegold:100,tempered_truegold:1500,truegold_dust:50,master_emblems:200,master_manuscripts:2,rare_shards:15,epic_shards:50,mythic_shards:125,governor_gear_score:3,infusion_score:3}},
 {key:"armament_type2",ar:"مسابقة العتاد · النسخة الثانية",en:"Armament Competition · Type 2",noteAr:"نسخة مطارق وWidgets وMithril؛ لا تحتسب الشظايا أو شعارات/مخطوطات الماسترز.",noteEn:"Forgehammer, Widget and Mithril version; no Hero Shards or Master resources score.",rates:{construction_speedups:1,research_speedups:1,training_speedups:1,master_learning_speedups:1,truegold:100,tempered_truegold:1500,truegold_dust:50,forgehammers:800,widgets:1600,mithril:8000,governor_gear_score:3,infusion_score:3}},
 {key:"steel_edge",ar:"حدّ الفولاذ · Steel Edge",en:"Steel Edge",noteAr:"خبرة العتاد تُحسب 500 نقطة لكل 100 XP؛ لا تخلطها مع نقاط قاعة الحكام.",noteEn:"Gear XP scores 500 points per 100 XP; do not apply this rate to Hall of Governors.",rates:{forgehammers:800,widgets:1600,gear_xp:5}},
 {key:"officer_type1",ar:"مشروع الضباط · القوات والتمائم",en:"Officer Project · Troop/Charm",noteAr:"نسخة القوات والتمائم؛ لا تُحتسب ترقيات عتاد الحاكم في هذه النسخة. استخدم حاسبة القوات لنقاط كل فئة جندي.",noteEn:"Troop and charm variant; Governor Gear upgrades do not score in this version. Use the Troop Calculator for tier-specific troop points.",rates:{forgehammers:6000,widgets:12000,mithril:60000,charm_score:70}},
 {key:"officer_type2",ar:"مشروع الضباط · الأبطال والعتاد",en:"Officer Project · Hero/Gear",noteAr:"نسخة الأبطال والعتاد؛ استخدم حاسبة الشظايا لنقاط الشظايا حسب الندرة. لا تُحتسب نقاط التعويذات في هذه النسخة.",noteEn:"Hero and gear variant; use the Shard Calculator for rarity-specific shard points. Charm upgrades do not score in this version.",rates:{forgehammers:6000,widgets:12000,rare_shards:350,epic_shards:1220,mythic_shards:3040,governor_gear_score:70}},

];

const EMPTY: Record<UpgradeKey,string> = Object.fromEntries(FIELDS.map(f=>[f.key,""])) as Record<UpgradeKey,string>;
const fmt=(n:number)=>Math.round(n).toLocaleString();
const KINGDOM_DAY_UNLOCKS:Partial<Record<UpgradeKey,number>>={master_emblems:113,master_manuscripts:113,master_learning_speedups:113,truegold_dust:225,tempered_truegold:323,infusion_score:617};

export function UpgradeEventPlannerPage(){
 const {activeAccount,language,t}=useAppContext();
 const ar=language==="ar";
 const [values,setValues]=useState<Record<UpgradeKey,string>>(EMPTY);const [kingdomDay,setKingdomDay]=useState("");
 useEffect(()=>{setValues({...EMPTY});setKingdomDay("");},[activeAccount?.id]);
 const scoringQuery=useQuery({queryKey:["game-reference","events-scoring"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("data,status,confidence").eq("dataset_key","events_scoring").maybeSingle();if(error)throw error;return data??null;},staleTime:300000});
 const totals=useMemo(()=>EVENTS.map(event=>{
  const eventKey=event.key.startsWith("hog")?"hall_of_governors":event.key==="sg"?"strongest_governor":event.key==="kvk"?"kingdom_of_power":event.key==="armament_type1"?"armament_type1":event.key==="armament_type2"?"armament_type2":event.key==="steel_edge"?"steel_edge":event.key==="officer_type1"?"officer_project_type1":event.key==="officer_type2"?"officer_project_type2":"alliance_brawl";
  const sourceIsValidated=["verified","catalogued"].includes(String(scoringQuery.data?.status))&&scoringQuery.data?.confidence==="cross_checked";
  const sourceRates=sourceIsValidated?scoringQuery.data?.data?.events?.[eventKey]:undefined;
  const dbRatesRaw:Rates=sourceRates?{
   construction_speedups:sourceRates.speedup_per_minute,research_speedups:sourceRates.speedup_per_minute,training_speedups:sourceRates.speedup_per_minute,
   truegold:sourceRates.truegold,truegold_dust:sourceRates.truegold_dust,tempered_truegold:sourceRates.tempered_truegold,
   forgehammers:sourceRates.forgehammer,widgets:sourceRates.widget,mithril:sourceRates.mithril,gear_xp:sourceRates.gear_xp_per_xp,master_emblems:sourceRates.master_emblem,master_manuscripts:sourceRates.master_manuscript,master_learning_speedups:sourceRates.master_learning_speedup_per_minute,
   rare_shards:sourceRates.rare_shard,epic_shards:sourceRates.epic_shard,mythic_shards:sourceRates.mythic_shard,roulette:sourceRates.roulette,
   pet_score:sourceRates.pet_score,advanced_marks:sourceRates.advanced_taming_mark,common_marks:sourceRates.common_taming_mark,
   charm_score:sourceRates.charm_score,governor_gear_score:sourceRates.governor_gear_score,infusion_score:sourceRates.infusion_score,
   construction_power:event.key==="hog45"?45:event.key==="hog30"?30:0,research_power:event.key==="hog45"?45:event.key==="hog30"?30:0,troop_power:event.key.startsWith("hog")?20:0
  }:{};
  const dbRates=Object.fromEntries(Object.entries(dbRatesRaw).filter(([,value])=>value!==undefined&&value!==null&&Number.isFinite(Number(value)))) as Rates;
  const rates={...event.rates,...dbRates};
  const getUnlock=(field:typeof FIELDS[number])=>KINGDOM_DAY_UNLOCKS[field.key]??((event.key==="armament_type2"||event.key==="officer_type1")&&field.key==="mithril"?225:undefined);const contributions=FIELDS.map(field=>{const amount=Math.max(0,Number(values[field.key]||0));const unlock=getUnlock(field);const eligible=!unlock||(kingdomDay.trim()!==""&&Number(kingdomDay)>=unlock);return {key:field.key,label:ar?field.ar:field.en,amount,points:eligible?amount*Number(rates[field.key]??0):0,locked:!!unlock&&!eligible,unlockDay:unlock};}).filter(x=>x.amount>0&&x.points>0);const lockedItems=FIELDS.filter(field=>{const unlock=getUnlock(field);return Number(values[field.key]||0)>0&&!!unlock&&(kingdomDay.trim()===""||Number(kingdomDay)<unlock);}).map(field=>({label:ar?field.ar:field.en,day:getUnlock(field)}));
  return {...event,points:contributions.reduce((sum,x)=>sum+x.points,0),contributions,lockedItems};
 }),[values,ar,scoringQuery.data,kingdomDay]);
 const lockedInputs=FIELDS.filter(field=>Number(values[field.key]||0)>0&&!!KINGDOM_DAY_UNLOCKS[field.key]&&(kingdomDay.trim()===""||Number(kingdomDay)<Number(KINGDOM_DAY_UNLOCKS[field.key])));
 const anyValue=FIELDS.some(f=>Number(values[f.key]||0)>0);
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"حاسبة نقاط الترقيات والأحداث":"Upgrade & Event Points Planner"}</h2><p className="text-sm text-muted">{ar?"أدخل الكميات التي تنوي استخدامها، وشوف نقاط كل حدث جنب بعض مع تفصيل مساهمة كل ترقية.":"Enter the amounts you plan to spend and compare every event's points side by side, with a breakdown by upgrade."}</p></div>
  <Card className="space-y-3"><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{ar?"الكميات المخطط استخدامها":"Planned upgrade quantities"}</h3><Button size="sm" variant="secondary" onClick={()=>setValues(EMPTY)}>{ar?"مسح الكل":"Clear all"}</Button></div><Field label={ar?"عمر المملكة بالأيام (مهم لفتح بعض النقاط)":"Kingdom age in days (required for gated points)"}><Input type="number" min="1" value={kingdomDay} onChange={e=>setKingdomDay(e.target.value)} placeholder={ar?"مثال: 973":"e.g. 973"}/></Field><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{FIELDS.map(field=><Field key={field.key} label={ar?field.ar:field.en}><div className="relative"><Input type="number" min="0" value={values[field.key]} onChange={e=>setValues(p=>({...p,[field.key]:e.target.value}))} placeholder="0"/>{field.unit&&<span className="pointer-events-none absolute end-3 top-3 text-xs text-muted">{field.unit}</span>}</div></Field>)}</div><p className="text-xs text-muted">{ar?"أدخل الزيادة الفعلية أو عدد العناصر المستخدمة، وليس رصيدك الإجمالي. العناصر التي لم تُفتح في عمر مملكتك لا تُحتسب.":"Enter actual usage, not inventory. Items not unlocked for your kingdom age are excluded."}</p>{lockedInputs.length>0&&<p className="text-xs text-amber-300">{ar?"لم تُحتسب العناصر التالية لأنها لم تُفتح بعد أو لم يدخل عمر المملكة يوم فتحها: ":"These items are excluded until their kingdom-day unlock: "}{lockedInputs.map(x=>(ar?x.ar:x.en)+" (Day "+KINGDOM_DAY_UNLOCKS[x.key]+")").join("، ")}</p>}</Card>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{totals.map(event=><Card key={event.key} className="space-y-3"><div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{ar?event.ar:event.en}</h3><Badge>{event.contributions.length} {ar?"بند":"items"}</Badge></div><p className="text-2xl font-bold tabular-nums">{fmt(event.points)} <span className="text-xs font-normal text-muted">{ar?"نقطة":"points"}</span></p>{event.lockedItems?.length>0&&<p className="text-xs text-amber-300">{ar?"لم تُحتسب العناصر التالية قبل يوم فتحها: ":"These items are excluded before their unlock day: "}{event.lockedItems.map((x:any)=>x.label+" (Day "+x.day+")").join("، ")}</p>}<details className="rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"تفاصيل المساهمة":"Contribution details"}</summary><div className="mt-2 space-y-2">{event.contributions.length?event.contributions.map(item=><div key={item.key} className="flex items-start justify-between gap-3 text-xs"><span className="text-muted">{item.label} × {fmt(item.amount)}</span><b className="shrink-0 tabular-nums">{fmt(item.points)}</b></div>):<p className="text-xs text-muted">{ar?"أدخل كميات في الأعلى لعرض التفاصيل.":"Enter quantities above to see the breakdown."}</p>}<p className="border-t border-line pt-2 text-[11px] text-muted">{ar?event.noteAr:event.noteEn}</p></div></details></Card>)}</div>
  {!anyValue&&<p className="text-center text-xs text-muted">{ar?"ابدأ بإدخال كميات الترقيات التي تفكر في استخدامها.":"Start by entering the upgrade amounts you are considering."}</p>}
  <details className="rounded-lg border border-line/70 p-2"><summary className="cursor-pointer text-xs text-muted">{ar?"ملاحظات الحساب":"Calculation notes"}</summary><div className="mt-2 space-y-2"><p className="text-xs text-muted">{ar?"النقاط نظرية وتعتمد على استخدام العنصر في يوم الحدث الصحيح؛ بعض المهام مرتبطة بعمر المملكة. راجع شاشة الحدث داخل اللعبة قبل الصرف.":"Points are theoretical and depend on using each item on its eligible event day; some tasks depend on kingdom age. Confirm the live event screen before spending."}</p>{(!scoringQuery.isLoading&&(scoringQuery.isError||!scoringQuery.data||!["verified","catalogued"].includes(String(scoringQuery.data.status))||scoringQuery.data.confidence!=="cross_checked"))&&<p className="text-xs text-amber-300">{ar?"يتم استخدام القيم الاحتياطية المضمنة حاليًا.":"Embedded fallback rates are currently being used."}</p>}</div></details>
 </div>;
}
