import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, EmptyState, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { supabase } from "../lib/supabase";
import { toast } from "sonner";
import type { AccountRecord } from "../lib/types";

type SkillRef = { id: string; name: string; max: number; unlock: string; effect: string; costs: number[] };
type MasterRef = { id: string; name: string; title: string; role: string; expertise: string; arrival: string; skills: SkillRef[]; source: string; image?: string };

const SKILL_NAMES_AR: Record<string, string> = {
 "valora.dance":"رقصة الصيد", "valora.leader":"القيادة بالقدوة", "valora.weapon":"هوس الأسلحة", "valora.savage":"أفضلية التوحش",
 "pan.falconer":"مُدرّب الصقور", "pan.steward":"حُسن الإدارة", "pan.masterArchitect":"المعماري الماهر", "pan.ways":"سبل ووسائل",
 "roman.teacher":"مُعلّم الأبطال", "roman.winner":"الفائز يحصد كل شيء", "roman.crowd":"محبوب الجماهير", "roman.desire":"الرغبة الوحيدة",
 "cassia.recruiter":"رئيس التجنيد", "cassia.firepower":"القوة النارية لتحقيق الفوز", "cassia.commando":"قوات النخبة", "cassia.mobilization":"التعبئة الملهمة",
 "guinevere.efficiency":"أقصى كفاءة", "guinevere.heart":"قلب رحيم", "guinevere.guidance":"الإرشاد الملكي", "guinevere.roundtable":"نداء المائدة المستديرة",
 "wilson.mobilization":"خبير التعبئة", "wilson.publicity":"الترويج للبطولة", "wilson.bounty":"مكافأة الفايكنج", "wilson.sponsorship":"رعاية المبارزة",
 "aena.shortcuts":"طرق مختصرة", "aena.keepers":"ما تجده تحتفظ به", "aena.delivery":"اندفاع التوصيل", "aena.trading":"خبير التجارة",
 "isnor.frontier":"خبير الحدود", "isnor.survival":"مهارات البقاء", "isnor.unexpected":"مكافآت غير متوقعة", "isnor.backchannels":"القنوات الخفية",
 "olander.oration":"الخطابة", "olander.meritocracy":"حكم الجدارة", "olander.combat":"حماسة القتال", "olander.combined":"الأسلحة المشتركة",
 "catherine.mystic":"امتيازات الاختبارات الغامضة", "catherine.pet":"خبير الحيوانات", "catherine.bounty":"مكافأة الوحوش", "catherine.traveler":"تكريمات المسافرين"
};
const skillName = (masterId: string, skill: SkillRef, arabic: boolean) =>
 arabic ? (SKILL_NAMES_AR[`${masterId}.${skill.id}`] ?? skill.name) : skill.name;


const MASTER_LABELS_AR: Record<string, {title:string; role:string; expertise:string}> = {
 valora:{title:"صائدة الدببة",role:"صيد الدببة",expertise:"غريزة الصياد"},
 pan:{title:"مسؤول القصر",role:"تطوير المدينة",expertise:"الاحتياطيات الفعّالة"},
 roman:{title:"بطل الساحة",role:"الساحة",expertise:"المقاتل النجمي"},
 cassia:{title:"قائدة المعركة",role:"المعارك والحشود",expertise:"بوق الشجاعة"},
 guinevere:{title:"ملكة السيف المقدس",role:"مواجهة أرض السيوف / الدوري",expertise:"مجال السيف المقدس"},
 wilson:{title:"المُنادي الملكي",role:"فعاليات التحالف والمتجر",expertise:"مرسوم التجارة"},
 aena:{title:"ملكة القوافل",role:"إمبراطورية التجار",expertise:"الثري المحسن"},
 isnor:{title:"المستكشف الأسطوري",role:"أرض الخلود",expertise:"خبير متمرس"},
 olander:{title:"الاستراتيجي المحنك",role:"مملكة القوة",expertise:"بصيرة ساحة المعركة"},
 catherine:{title:"الكونتيسة",role:"الغزو / الاختبار الغامض / الحيوانات / الرعب / الرحلات",expertise:"مزايا الغزو"}
};
const SKILL_EFFECTS_AR: Record<string,string> = {
 "valora.dance":"زيادة سعة حشد دب الصيد الذي تقوده.",
 "valora.leader":"الحصول على أجزاء خبرة تعزيز إضافية لمعدات الأبطال في كل مرة لصيد الدب.",
 "valora.weapon":"الحصول على مطارق صياغة إضافية في كل مرة لصيد الدب.",
 "valora.savage":"زيادة سعة القوات المرسلة لمهاجمة الدب.",
 "pan.falconer":"زيادة مهام استخبارات برج المراقبة اليومية.",
 "pan.steward":"زيادة استعادة نقاط التحمل للحاكم في المخزن.",
 "pan.masterArchitect":"تقليل وقت كل ترقية بناء جديدة بمقدار ثابت بعد احتساب مكافآت السرعة.",
 "pan.ways":"الحصول على شارات الغموض وتحديثات مجانية إضافية للمتجر الغامض.",
 "roman.teacher":"تعزيز إحصائيات المعركة لمرافقة الساحة.",
 "roman.winner":"زيادة مكافآت رموز الساحة اليومية والأسبوعية.",
 "roman.crowd":"تخفيض أسعار بعض عناصر متجر الساحة.",
 "roman.desire":"تعزيز إحصائيات الأبطال في معارك الساحة.",
 "cassia.recruiter":"زيادة فرص الحصول على قوات عالية المستوى وميداليات الجنود.",
 "cassia.firepower":"زيادة هجوم ودفاع جميع فرقك.",
 "cassia.commando":"زيادة الفتك والصحة لجميع فرقك.",
 "cassia.mobilization":"زيادة سعة القوات في الحشود التي تقودها.",
 "guinevere.efficiency":"تحسين مكافآت وكفاءة فعاليات أرض السيوف.",
 "guinevere.heart":"تحسين التعافي والعلاج في أرض السيوف.",
 "guinevere.guidance":"زيادة الفتك والصحة لفرقك في مواجهة أرض السيوف ودوري القمة.",
 "guinevere.roundtable":"زيادة سعة الحشود التي تقودها في أرض السيوف.",
 "wilson.mobilization":"زيادة نقاط التعبئة ومراحل المكافآت في تعبئة التحالف.",
 "wilson.publicity":"تحسين مكافآت بطولة التحالف.",
 "wilson.bounty":"زيادة نقاط ومكافآت انتقام الفايكنج.",
 "wilson.sponsorship":"تحسين مكافآت شجار التحالف.",
 "aena.shortcuts":"تقليل مدة رحلات القوافل بنسبة تصل إلى 20%، مع 3 تحديثات مجانية إضافية لكل قافلة.",
 "aena.keepers":"ضمان العثور على قطعة بضائع إضافية واحدة عند نجاح غارة القوافل.",
 "aena.delivery":"فرصة تصل إلى 50% لاستعادة قطعة بضائع عند تعرض القافلة للنهب، مع صناديق نخبة إضافية غير قابلة للنهب ابتداءً من المستوى 6.",
 "aena.trading":"بعد كل 4 مهام مرافقة مكتملة، تصبح القافلة التالية أسطورية ولا تنخفض جودتها عند التحديث؛ ويُضاف مرافقة قافلة يومية عند المستوى 10.",
 "isnor.frontier":"زيادة خبرة تطوير مهارات الحدود بنسبة تصل إلى 50% عند هزيمة حراس القيصر في أرض الخلود.",
 "isnor.survival":"زيادة سعة انتشار الفرقة في أرض الخلود حتى 50,000 جندي، وتقليل وقت تعافي الأبطال بعد الهزيمة حتى 60%.",
 "isnor.unexpected":"الحصول على ما يصل إلى 60 تصميم تعويذة عند جمع 200,000 من خام النحاس في فعالية أرض الخلود.",
 "isnor.backchannels":"إنتاج خام النحاس تلقائيًا بمعدل يصل إلى 5,000 في الدقيقة، والحصول على 100 دليل تعويذة إضافي عند جمع 200,000 خام نحاس.",
 "olander.oration":"زيادة نقاط مرحلة الاستعداد ومكافآت النقاط الشخصية اليومية.",
 "olander.meritocracy":"زيادة عملات المملكة وتحسين عناصر متجر مملكة القوة.",
 "olander.combat":"زيادة الفتك والصحة لفرقك خلال مرحلة المعركة.",
 "olander.combined":"زيادة سعة الحشود خلال مرحلة المعركة.",
 "catherine.mystic":"الحصول على بلورات الاختبار من غارات الاختبار الغامض.",
 "catherine.pet":"زيادة محاولات مغامرات الحيوانات وفرصة الحصول على مكافآت مضاعفة.",
 "catherine.bounty":"الحصول على صناديق الكونتيسة من حشود الرعب.",
 "catherine.traveler":"الحصول على صناديق الكونتيسة من أنشطة رحلة العوالم."
};
const CLASS_NAMES_AR=["غريب","معرفة 1","معرفة 2","معرفة 3","صديق 1","صديق 2","صديق 3","مقرّب 1","مقرّب 2","مقرّب 3","روح قرينة"];
const localizedMasterText = (master:MasterRef, ar:boolean) => {
 const labels=MASTER_LABELS_AR[master.id];
 return ar && labels ? labels : {title:master.title,role:master.role,expertise:master.expertise};
};
const localizedEffect = (masterId:string, skill:SkillRef, ar:boolean) =>
 ar ? (SKILL_EFFECTS_AR[`${masterId}.${skill.id}`] ?? skill.effect) : skill.effect;

const MASTERS: MasterRef[] = [
 {id:"valora",name:"Valora",title:"Bear Hunter",role:"Bear Hunt",expertise:"Hunter Instinct",arrival:"Kingdom day 197",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-valora.webp",source:"https://ks-toolkit.com/data/masters/valora/",skills:[
  {id:"dance",name:"Dance of the Hunt",max:10,unlock:"Stranger",effect:"Raging Bear Rally Squad Capacity",costs:[0,70,140,210,280,350,420,490,560,630]},
  {id:"leader",name:"Leader By Example",max:5,unlock:"Acquaintance 2",effect:"Extra Bear Hunt enhancement XP",costs:[0,400,800,1600,3200]},
  {id:"weapon",name:"Weapon Obsession",max:5,unlock:"Acquaintance 3",effect:"Bear Hunt rewards",costs:[0,500,1000,2000,4000]},
  {id:"savage",name:"Savage Advantage",max:10,unlock:"Casual 1",effect:"Bear Hunt damage and rewards",costs:[0,100,200,300,400,500,600,700,800,900]}
 ]},
 {id:"pan",name:"Pan",title:"Palace Administrator",role:"Town Development",expertise:"Efficient Reserves",arrival:"Kingdom day 113+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-pan.webp",source:"https://ks-toolkit.com/data/masters/pan/",skills:[
  {id:"falconer",name:"Falconer",max:5,unlock:"Acquaintance 1",effect:"Daily Watchtower Intel Missions",costs:[0,500,1000,2000,4000]},
  {id:"steward",name:"Good Steward",max:5,unlock:"Acquaintance 2",effect:"Storehouse Governor Stamina replenishment",costs:[0,400,800,1600,3200]},
  {id:"masterArchitect",name:"Master Architect · المتخصص",max:5,unlock:"Acquaintance 3",effect:"خصم ثابت من وقت كل بناء جديد: 2 / 3 / 4 / 6 / 8 ساعات",costs:[0,200,400,800,1600]},
  {id:"ways",name:"Ways and Means",max:10,unlock:"Casual 1",effect:"Mystery Badges and free Mystery Shop refreshes",costs:[0,100,200,300,400,500,600,700,800,900]}
 ]},
 {id:"roman",name:"Roman",title:"Arena Champion",role:"Arena",expertise:"Star Belligerent",arrival:"Kingdom day 113+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-roman.webp",source:"https://ks-toolkit.com/data/masters/roman/",skills:[
  {id:"teacher",name:"Teacher of Champions",max:10,unlock:"Acquaintance 1",effect:"Arena Escort battle stats",costs:[0,600,1200,1800,2400,3000,3600,4200,4800,5400]},
  {id:"winner",name:"Winner Take All",max:10,unlock:"Acquaintance 2",effect:"Daily and Weekly Arena Token rewards",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"crowd",name:"Crowd Favorite",max:10,unlock:"Acquaintance 3",effect:"Discounted Arena Shop items",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"desire",name:"One Desire",max:10,unlock:"Casual 1",effect:"Arena battle hero stats",costs:[0,600,1200,1800,2400,3000,3600,4200,4800,5400]}
 ]},
 {id:"cassia",name:"Cassia",title:"Battle Master",role:"Battle / Rallies",expertise:"Horn of Valor",arrival:"Kingdom day 155+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-cassia.webp",source:"https://ks-toolkit.com/data/masters/cassia/",skills:[
  {id:"recruiter",name:"Recruiter In Chief",max:10,unlock:"Acquaintance 1",effect:"Extra high-level troop recruitment and Soldier Medallions",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"firepower",name:"Firepower to Win",max:20,unlock:"Acquaintance 2",effect:"Squad Attack and Defense",costs:[0,500,1000,1500,2000,2500,3000,3500,4000,4500,5000,5500,6000,7000,8000,8000,9000,9000,10000,10000]},
  {id:"commando",name:"Commando",max:20,unlock:"Acquaintance 3",effect:"Squad Lethality and Health",costs:[0,800,1500,2200,3000,3800,4500,5200,6000,6800,7500,8200,9000,10500,12000,12000,13500,13500,15000,15000]},
  {id:"mobilization",name:"Inspiring Mobilization",max:20,unlock:"Casual 1",effect:"Rally Squad Capacity",costs:[0,800,1500,2200,3000,3800,4500,5200,6000,6800,7500,8200,9000,10500,12000,12000,13500,13500,15000,15000]}
 ]},
 {id:"guinevere",name:"Guinevere",title:"Queen of Holy Sword",role:"Swordland Showdown / Summit",expertise:"Holy Sword Domain",arrival:"Kingdom day 197+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-guinevere.webp",source:"https://ks-toolkit.com/data/masters/guinevere/",skills:[
  {id:"efficiency",name:"Max Efficiency",max:10,unlock:"Acquaintance 1",effect:"Swordland rewards and efficiency",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"heart",name:"Merciful Heart",max:10,unlock:"Acquaintance 2",effect:"Swordland healing / recovery",costs:[0,500,1000,1500,2000,2500,3000,3500,4000,4500]},
  {id:"guidance",name:"Royal Guidance",max:20,unlock:"Acquaintance 3",effect:"Swordland combat bonuses",costs:[0,200,500,700,1000,1200,1500,1700,2000,2300,2500,2700,3000,3500,4000,4000,4500,4500,5100,5100]},
  {id:"roundtable",name:"Call of Round Table",max:20,unlock:"Casual 1",effect:"Rally Capacity during Swordland",costs:[0,300,700,1000,1400,1800,2100,2400,2800,3200,3500,3800,4200,4900,5700,5700,6400,6400,7100,7100]}
 ]},
 {id:"wilson",name:"Wilson",title:"Royal Herald",role:"Alliance Events / Shop",expertise:"Trade Decree",arrival:"Kingdom day 197+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-wilson.webp",source:"https://ks-toolkit.com/data/masters/wilson/",skills:[
  {id:"mobilization",name:"Mobilization Master",max:10,unlock:"Acquaintance 1",effect:"Alliance Mobilization points and milestone tiers",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"publicity",name:"Championship Publicity",max:10,unlock:"Acquaintance 2",effect:"Alliance Championship rewards",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"bounty",name:"Viking Bounty",max:10,unlock:"Acquaintance 3",effect:"Viking event rewards",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"sponsorship",name:"Duel Sponsorship",max:10,unlock:"Casual 1",effect:"Alliance Brawl rewards",costs:[0,500,1000,1500,2000,2500,3000,3500,4000,4500]}
 ]},
 {id:"aena",name:"Aena",title:"Caravan Queen",role:"Merchant Empire",expertise:"Beneficent Mogul",arrival:"Kingdom day 281+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-aena.webp",source:"https://ks-toolkit.com/data/masters/aena/",skills:[
  {id:"shortcuts",name:"Shortcuts",max:10,unlock:"Acquaintance 1",effect:"Caravan journey time and free refreshes",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"keepers",name:"Finder's Keepers",max:10,unlock:"Acquaintance 2",effect:"Chance to find extra cargo",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"delivery",name:"Delivery Drive",max:10,unlock:"Acquaintance 3",effect:"Recover cargo after raids and Elite Strongboxes",costs:[0,600,1200,1800,2400,3000,3600,4200,4800,5400]},
  {id:"trading",name:"Trading Ace",max:10,unlock:"Casual 1",effect:"Legendary caravan guarantee and extra daily caravan",costs:[0,1200,2400,3600,4800,6000,7200,8400,9600,10800]}
 ]},
 {id:"isnor",name:"Isnor",title:"Legendary Explorer",role:"Eternity's Reach",expertise:"Old Hand",arrival:"Kingdom day 281+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-isnor.webp",source:"https://ks-toolkit.com/data/masters/isnor/",skills:[
  {id:"frontier",name:"Frontier Master",max:10,unlock:"Acquaintance 1",effect:"Frontier Skill upgrade XP",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"survival",name:"Survival Skills",max:10,unlock:"Acquaintance 2",effect:"Deployment capacity and recovery time",costs:[0,300,600,900,1200,1500,1800,2100,2400,2700]},
  {id:"unexpected",name:"Unexpected Benefits",max:10,unlock:"Acquaintance 3",effect:"Charm Designs from Copper Ore",costs:[0,1000,2000,3000,4000,5000,6000,7000,8000,9000]},
  {id:"backchannels",name:"Backchannels",max:10,unlock:"Casual 1",effect:"Copper Ore income and Charm Guides",costs:[0,1200,2400,3600,4800,6000,7200,8400,9600,10800]}
 ]},
 {id:"olander",name:"Olander",title:"Calculating Strategist",role:"Kingdom of Power",expertise:"Battlefield Insight",arrival:"Kingdom day 365+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-olander.webp",source:"https://kingshot.net/database/masters/olander",skills:[
  {id:"oration",name:"Oration",max:10,unlock:"Acquaintance 1",effect:"Preparation Phase points and daily Personal Point reward tiers",costs:[0,500,1000,1500,2000,2500,3000,3500,4000,4500]},
  {id:"meritocracy",name:"Meritocracy",max:10,unlock:"Acquaintance 2",effect:"Kingdom Coins and Kingdom of Power Shop items",costs:[0,500,1000,1500,2000,2500,3000,3500,4000,4500]},
  {id:"combat",name:"Combat Fervor",max:20,unlock:"Acquaintance 3",effect:"Squad Lethality and Health during Battle Phase",costs:[0,800,1500,2200,3000,3800,4500,5200,6000,6800,7500,8200,9000,10500,12000,12000,13500,13500,15000,15000]},
  {id:"combined",name:"Combined Arms",max:20,unlock:"Casual 1",effect:"Rally Capacity during Battle Phase",costs:[0,800,1500,2200,3000,3800,4500,5200,6000,6800,7500,8200,9000,10500,12000,12000,13500,13500,15000,15000]}
 ]},
 {id:"catherine",name:"Catherine",title:"The Countess",role:"Conquest / Mystic Trial / Pets / Terror / Journeys",expertise:"Conquest Boons",arrival:"Kingdom day 365+",image:"https://cdn.kingshotmastery.com/images/masters/kingshot-master-catherine.webp",source:"https://kingshot.net/database/masters/catherine",skills:[
  {id:"mystic",name:"Mystic Privileges",max:5,unlock:"Acquaintance 1",effect:"Trial Crystals from Mystic Trial raids",costs:[0,1000,2000,3000,4000]},
  {id:"pet",name:"Pet Master",max:5,unlock:"Acquaintance 2",effect:"Pet Adventure attempts and double-reward chance",costs:[0,1000,2000,3000,4000]},
  {id:"bounty",name:"Beastly Bounty",max:5,unlock:"Acquaintance 3",effect:"Countess Chests from Terror rallies",costs:[0,1000,2000,3000,4000]},
  {id:"traveler",name:"Traveler Honors",max:10,unlock:"Casual 1",effect:"Countess Chests from Realm Journey activities",costs:[0,600,1200,1800,2400,3000,3600,4200,4800,5400]}
 ]}
];
const CLASS_NAMES=["Stranger","Acquaintance 1","Acquaintance 2","Acquaintance 3","Casual 1","Casual 2","Casual 3","Close 1","Close 2","Close 3","Kindred Soul"];
const AFFINITY_LEVELS=[0,1,...Array.from({length:10},(_,i)=>(i+1)*10)];
const RESEARCH_LEVELS=Array.from({length:101},(_,i)=>i*10);
const nf=(v:number)=>Math.round(v).toLocaleString();
const sumPath=(costs:number[],from:number,to:number)=>costs.slice(Math.max(0,from),Math.max(0,to)).reduce((a,b)=>a+(Number(b)||0),0);
const affinityTotalAtMilestone=(masterData:any,level:number):number|null=>{const costs=masterData?.affinity_level_costs;if(!Array.isArray(costs)||costs.length<10||!Number.isInteger(level)||level<0||level>100||(level!==1&&level%10!==0))return null;if(level===0)return 0;if(level===1)return Number(masterData.affinity_settlement_cost??1000);if(level%10!==0)return null;const bands=costs.slice(0,level/10);if(bands.some((v:any)=>!Number.isFinite(Number(v))))return null;return Number(masterData.affinity_settlement_cost??1000)+bands.reduce((a:number,b:any)=>a+Number(b),0)};
const defaultData=(master:MasterRef)=>({master_name:master.name,affinity_level:0,relationship_stage:0,expertise_level:1,skills:Object.fromEntries(master.skills.map(s=>[s.id,0])),research_level:0});
export function MastersPage(){
 const {activeAccount,language,t}=useAppContext();const ar=language==="ar";const qc=useQueryClient();
 const q=useQuery({queryKey:["records",activeAccount?.id,"masters"],enabled:!!activeAccount,queryFn:async()=>{const {data,error}=await supabase.from("account_records").select("*").eq("account_id",activeAccount!.id).eq("category","masters");if(error)throw error;return (data??[]) as AccountRecord[];}});
 const buildingPlans=useQuery({queryKey:["records",activeAccount?.id,"buildings"],enabled:!!activeAccount,queryFn:async()=>{const {data,error}=await supabase.from("account_records").select("*").eq("account_id",activeAccount!.id).eq("category","buildings");if(error)throw error;return (data??[]) as AccountRecord[];}});
 const masterReference=useQuery({queryKey:["game-reference","masters"],queryFn:async()=>{const {data,error}=await supabase.from("game_reference_datasets").select("data,status,confidence,source_url,notes").eq("dataset_key","masters").maybeSingle();if(error)throw error;return data?.data??null;}});
 const [selected,setSelected]=useState("pan");const [calcSkill,setCalcSkill]=useState("masterArchitect");const [to,setTo]=useState("0");
 const [drafts,setDrafts]=useState<Record<string,any>>({});
 const records=q.data??[];const byName=new Map(records.map(r=>[r.record_name.toLowerCase(),r]));
 useEffect(()=>{if(!q.isSuccess||!buildingPlans.isSuccess)return;const legacyPlan=(buildingPlans.data??[]).find(r=>r.record_name==="Building Upgrade Plans");const legacySettings=(buildingPlans.data??[]).find(r=>r.record_name==="Building Upgrade Settings");const legacyPanLevel=Number((legacyPlan?.data as any)?.pan_architect_level??(legacySettings?.data as any)?.pan_architect_level??0);setDrafts(Object.fromEntries(MASTERS.map(m=>{const saved=byName.get(m.name.toLowerCase())?.data as any??{};const skills={...defaultData(m).skills,...(saved.skills??{})};if(m.id==="pan"&&saved.skills?.masterArchitect==null)skills.masterArchitect=Math.max(0,Math.min(5,legacyPanLevel));const affinity=Math.max(0,Math.min(100,Number(saved.affinity_level)||0));const relationship=Math.max(0,Math.min(10,Number(saved.relationship_stage)||0));const research=Math.max(0,Math.min(1000,Number(saved.research_level)||0));return [m.id,{...defaultData(m),...saved,affinity_level:affinity,relationship_stage:relationship,target_affinity_level:Math.max(affinity,Math.min(100,Number(saved.target_affinity_level??affinity)||0)),target_relationship_stage:Math.max(relationship,Math.min(10,Number(saved.target_relationship_stage??relationship)||0)),target_research_level:Math.max(research,Math.min(1000,Number(saved.target_research_level??research)||0)),skills}]})));},[activeAccount?.id,q.isSuccess,q.data,buildingPlans.isSuccess,buildingPlans.data]);
 const baseActive=MASTERS.find(m=>m.id===selected)??MASTERS[0];const masterCostData=(masterReference.data as any)?.masters?.[baseActive.id];const active:MasterRef={...baseActive,skills:baseActive.skills.map(s=>({...s,costs:masterCostData?.skill_costs?.[s.id]??s.costs}))};const draft=drafts[active.id]??defaultData(active);
 const skill=active.skills.find(s=>s.id===calcSkill)??active.skills[0];
 useEffect(()=>{const firstSkill=active.skills[0];setCalcSkill(firstSkill?.id??"");setTo(String(Number(drafts[active.id]?.skills?.[firstSkill?.id])||0));},[selected]);
 useEffect(()=>{setTo(String(Number(drafts[active.id]?.skills?.[calcSkill])||0));},[calcSkill]);
 const mutation=useMutation({mutationFn:async(master:MasterRef)=>{if(!activeAccount)throw Error("No active account");const d=drafts[master.id]??defaultData(master);const old=byName.get(master.name.toLowerCase());const masterData=(masterReference.data as any)?.masters?.[master.id];const currentAffinityAuto=affinityTotalAtMilestone(masterData,Number(d.affinity_level)||0);const targetAffinityLevel=Math.max(Number(d.affinity_level)||0,Number(d.target_affinity_level??d.affinity_level)||0);const targetAffinityAuto=affinityTotalAtMilestone(masterData,targetAffinityLevel);const savedData={...d,target_affinity_level:targetAffinityLevel,affinity_points_current:currentAffinityAuto??Math.max(0,Number(d.affinity_points_current)||0),affinity_points_target:targetAffinityAuto??Math.max(Number(d.affinity_points_current)||0,Number(d.affinity_points_target??d.affinity_points_current)||0)};const payload={record_name:master.name,data:{...savedData,master_name:master.name,skills:{...(d.skills??{})},updated_at:new Date().toISOString()}};const res=old?await supabase.from("account_records").update({data:payload.data}).eq("id",old.id).eq("account_id",activeAccount.id).eq("category","masters").select("id").maybeSingle():await supabase.from("account_records").insert({account_id:activeAccount.id,category:"masters",...payload}).select("id").single();if(res.error)throw res.error;if(!res.data)throw new Error("No master record was saved");},onSuccess:async()=>{await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"masters"]});toast.success(ar?"تم حفظ بيانات الماستر":"Master saved");},onError:e=>toast.error(e.message)});
 const affinityLevelNow=Math.max(0,Math.min(100,Number(draft.affinity_level)||0));const affinityLevelTarget=Math.max(affinityLevelNow,Math.min(100,Number(draft.target_affinity_level??affinityLevelNow)||0));const relationshipNow=Math.max(0,Math.min(10,Number(draft.relationship_stage)||0));const autoAffinityCurrent=affinityTotalAtMilestone(masterCostData,affinityLevelNow);const autoAffinityTarget=affinityTotalAtMilestone(masterCostData,affinityLevelTarget);const affinityPointsNow=autoAffinityCurrent??Math.max(0,Number(draft.affinity_points_current)||0);const affinityPointsTarget=Math.max(affinityPointsNow,autoAffinityTarget??(Number(draft.affinity_points_target??affinityPointsNow)||0));
 const researchNow=Math.max(0,Math.min(1000,Number(draft.research_level)||0));const researchTarget=Math.max(researchNow,Math.min(1000,Number(draft.target_research_level??researchNow)));
 const researchCost=(level:number)=>{const band=(masterReference.data as any)?.research_cost_bands?.find((x:any)=>level>=Number(x.from_level)&&level<=Number(x.to_level));return Number(band?.cost_per_level??(level<=200?5:level<=400?10:level<=600?20:level<=800?30:60));};
 let researchEmblems=0;for(let level=researchNow+1;level<=researchTarget;level++)researchEmblems+=researchCost(level);
 const skillPower=Math.max(0,Math.min(skill.max,Number(draft.skills?.[skill.id])||0));const skillFrom=skillPower;const skillTo=Math.max(skillFrom,Math.min(skill.max,Number(to)||0));
 const exactSkillCost=sumPath(skill.costs,skillFrom,skillTo);
 const calculatedSkillCost=exactSkillCost;

 const classTarget=Math.max(relationshipNow,Math.min(10,Number(draft.target_relationship_stage??relationshipNow)));
 const emblemPerClass=(masterId:string,index:number)=>masterId==="cassia"?[0,20,40,80,120,160,200,240,280,320,360][index]:masterId==="isnor"?[0,10,20,30,40,50,60,70,80,90,100][index]:masterId==="olander"?[0,20,40,60,80,100,120,140,160,180,200][index]:masterId==="pan"||masterId==="valora"?[0,5,10,15,20,25,30,35,40,45,50][index]:masterId==="wilson"?[0,6,12,18,24,30,36,42,48,54,60][index]:masterId==="guinevere"?[0,12,24,36,48,60,72,84,96,108,120][index]:[0,8,16,24,32,40,48,56,64,72,80][index];
 const classEmblemCosts=masterCostData?.class_emblem_costs??[0,...Array.from({length:10},(_,i)=>emblemPerClass(active.id,i+1))];let classEmblems=0;for(let i=relationshipNow+1;i<=classTarget;i++)classEmblems+=Number(classEmblemCosts[i]??0);const affinityMaxPoints=masterCostData?.affinity_to_max;const affinityPointsRemaining=Math.max(0,affinityPointsTarget-affinityPointsNow);const affinityCurrentAuto=autoAffinityCurrent!==null;const affinityTargetAuto=autoAffinityTarget!==null;const affinityGiftValues=(masterReference.data as any)?.affinity_gifts??{elite_spices:1000,silver_goblet:100,copper_horn:10};const eliteSpices=Math.floor(affinityPointsRemaining/Number(affinityGiftValues.elite_spices||1000));const afterSpices=affinityPointsRemaining-eliteSpices*Number(affinityGiftValues.elite_spices||1000);const silverGoblets=Math.floor(afterSpices/Number(affinityGiftValues.silver_goblet||100));const afterGoblets=afterSpices-silverGoblets*Number(affinityGiftValues.silver_goblet||100);const copperHorns=Math.ceil(afterGoblets/Number(affinityGiftValues.copper_horn||10));const affinityGiftOverage=Math.max(0,copperHorns*Number(affinityGiftValues.copper_horn||10)-afterGoblets);
 if(!activeAccount)return <EmptyState title={t("selectAccountFirst")}/>;
 return <div className="space-y-4">
  <div><h2 className="text-xl font-bold">{ar?"الماسترز":"Masters"}</h2><p className="text-sm text-muted">{ar?"قسم مستقل لمتابعة كل Master: الخبرة، العلاقة، المهارات، وأبحاث الماستر. بيانات التطوير محفوظة لكل حساب.":"Independent Master tracker: Expertise, Affinity, relationship, skills and Master Research. Progress is saved per game account."}</p></div>
  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{MASTERS.map(m=>{const d=drafts[m.id]??defaultData(m);return <button key={m.id} onClick={()=>setSelected(m.id)} className={"rounded-xl border p-3 text-start transition "+(selected===m.id?"border-gold bg-gold/10":"border-line bg-panel hover:border-gold/50")}><div className="flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-3"><div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-line bg-panel2">{m.image&&<img src={m.image} alt={m.name} loading="lazy" onError={e=>{e.currentTarget.style.display="none";e.currentTarget.nextElementSibling?.classList.remove("hidden");}} className="h-full w-full object-cover"/>}<div className={"h-full w-full place-items-center text-lg font-bold text-gold "+(m.image?"hidden grid":"grid")}>{m.name.slice(0,1)}</div></div><div className="min-w-0"><b>{m.name}</b><p className="text-xs text-muted">{ar?localizedMasterText(m,true).title:m.title}</p></div></div><Badge>{ar?localizedMasterText(m,true).role:m.role}</Badge></div><p className="mt-2 text-xs text-muted">{ar?"العلاقة: ":"Relationship: "}{ar?CLASS_NAMES_AR[Math.max(0,Math.min(10,Number(d.relationship_stage)||0))]:CLASS_NAMES[Math.max(0,Math.min(10,Number(d.relationship_stage)||0))]} · {ar?"Affinity ":"Affinity "}{Math.max(0,Math.min(100,Number(d.affinity_level)||0))}/100</p><div className="mt-2 grid grid-cols-4 gap-1">{m.skills.map(s=><div key={s.id} className="rounded-md bg-panel2 px-1 py-1 text-center text-[10px]">{d.skills?.[s.id]??0}/{s.max}</div>)}</div></button>})}</div>
  <Card className="space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-line bg-panel2">{active.image&&<img src={active.image} alt={active.name} loading="lazy" onError={e=>{e.currentTarget.style.display="none";e.currentTarget.nextElementSibling?.classList.remove("hidden");}} className="h-full w-full object-cover"/>}<div className={"h-full w-full place-items-center text-xl font-bold text-gold "+(active.image?"hidden grid":"grid")}>{active.name.slice(0,1)}</div></div><div><h3 className="font-semibold">{active.name} · {ar?localizedMasterText(active,true).title:active.title}</h3><p className="text-xs text-muted">{ar?localizedMasterText(active,true).expertise:active.expertise} · {ar?localizedMasterText(active,true).role:active.role} · {ar?active.arrival.replace("Kingdom day ","يوم المملكة ").replace("+"," فأكثر"):active.arrival}</p></div></div><a className="text-xs text-gold underline" href={active.source} target="_blank" rel="noreferrer">{ar?"مرجع البيانات":"Data reference"}</a></div>
   <div className="grid gap-3 sm:grid-cols-3">
    <Field label={ar?"مستوى Affinity الحالي":"Current Affinity level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={affinityLevelNow} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,affinity_level:Number(e.target.value)}}))}>{[...new Set([...AFFINITY_LEVELS,affinityLevelNow])].sort((a,b)=>a-b).map(level=><option key={level} value={level}>{level}</option>)}</select></Field>
    <Field label={ar?"رتبة العلاقة الحالية":"Current relationship rank"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={relationshipNow} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,relationship_stage:Number(e.target.value)}}))}>{CLASS_NAMES.map((n,i)=><option key={i} value={i}>{ar?CLASS_NAMES_AR[i]:n}</option>)}</select></Field>
    <Field label={ar?"مستوى التخصص الحالي":"Current Expertise level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={draft.expertise_level??1} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,expertise_level:Number(e.target.value)}}))}>{Array.from({length:11},(_,i)=><option key={i} value={i+1}>Lv. {i+1}</option>)}</select></Field>
   </div>
   <p className="text-[10px] text-muted">{ar?"مستوى Affinity الأقصى 100 فقط، وكل 10 مستويات تفتح رتبة علاقة جديدة؛ 110 ليس مستوى داخل اللعبة.":"Affinity maxes at 100; every 10 levels unlocks a new relationship rank. 110 is not an in-game level."}</p><div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"مستوى Affinity المستهدف":"Target Affinity level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={affinityLevelTarget} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,target_affinity_level:Number(e.target.value)}}))}>{[...new Set([...AFFINITY_LEVELS,affinityLevelTarget])].sort((a,b)=>a-b).map(level=><option key={level} value={level}>{level}</option>)}</select></Field><Field label={ar?"رتبة العلاقة المستهدفة":"Target relationship rank"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={classTarget} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,target_relationship_stage:Number(e.target.value)}}))}>{CLASS_NAMES.map((n,i)=><option key={i} value={i}>{ar?CLASS_NAMES_AR[i]:n}</option>)}</select></Field></div>
   <div className="grid gap-2 sm:grid-cols-2">{affinityCurrentAuto?<div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"Affinity التراكمي الحالي (محسوب)":"Current cumulative Affinity (calculated)"}</p><b>{nf(affinityPointsNow)}</b></div>:<Field label={ar?"Affinity التراكمي الحالي (مستوى غير عشري)":"Current cumulative Affinity (between milestones)"}><Input type="number" min="0" value={affinityPointsNow} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,affinity_points_current:Math.max(0,Number(e.target.value)||0)}}))}/></Field>}{affinityTargetAuto?<div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"Affinity التراكمي المستهدف (محسوب)":"Target cumulative Affinity (calculated)"}</p><b>{nf(affinityPointsTarget)}</b></div>:<Field label={ar?"Affinity التراكمي المستهدف (مستوى غير عشري)":"Target cumulative Affinity (between milestones)"}><Input type="number" min={affinityPointsNow} value={affinityPointsTarget} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,affinity_points_target:Math.max(affinityPointsNow,Number(e.target.value)||0)}}))}/></Field>}<div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"Affinity المطلوب من الحالي إلى الهدف":"Affinity needed from current to target"}</p><b>{nf(affinityPointsRemaining)}</b><p className="text-[10px] text-muted">{affinityCurrentAuto&&affinityTargetAuto?(ar?"التكلفة محسوبة تلقائيًا من جدول كل 10 مستويات، وتشمل تكلفة الاستقرار عند البدء من مستوى 0.":"Calculated from the verified 10-level bands; starting at level 0 includes the initial settling cost."): (ar?"المستويات الواقعة بين درجات العشرة تحتاج إدخال التراكمي يدويًا؛ درجات 0،10،20…100 محسوبة تلقائيًا.":"Levels between 10-point milestones require a manual cumulative value; 0,10,20…100 are calculated automatically.")}</p><p className="mt-1 text-[10px] text-muted">{typeof affinityMaxPoints==="number"?(ar?"إجمالي الماكس من قبل الاستقرار (يشمل تكلفة الاستقرار): ":"Total from before settling (includes settlement cost): ")+nf(affinityMaxPoints):(ar?"إجمالي الماكس غير متحقق لهذا الماستر بعد.":"Max total is not independently verified for this Master yet.")}</p></div><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"توزيع هدايا Affinity المكافئ":"Equivalent Affinity gift mix"}</p><div className="mt-1 space-y-1 text-xs"><div className="flex justify-between"><span>{ar?"توابل النخبة × 1,000":"Elite Spices × 1,000"}</span><b>{nf(eliteSpices)}</b></div><div className="flex justify-between"><span>{ar?"كؤوس فضية × 100":"Silver Goblets × 100"}</span><b>{nf(silverGoblets)}</b></div><div className="flex justify-between"><span>{ar?"قرون نحاسية × 10":"Copper Horns × 10"}</span><b>{nf(copperHorns)}</b></div></div><p className="mt-1 text-[10px] text-muted">{ar?"تقسيم من الأكبر للأصغر؛ الفائض بسبب التقريب: ":"Largest gifts first; rounding surplus: "}{nf(affinityGiftOverage)}</p></div><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"Emblems المطلوبة للعلاقة":"Relationship Emblems required"}</p><b>{nf(classEmblems)}</b><p className="text-[10px] text-muted">{masterCostData?.validation?.class_emblem_costs==="cross_checked"?(ar?"تكاليف المراحل متقاطعة التحقق مع المراجع.":"Class costs cross-checked against references."):(ar?"هذه التكاليف مبدئية؛ تحقق منها داخل اللعبة قبل الصرف.":"These class costs are provisional; verify in-game before spending.")}</p></div></div>
   <div className="border-t border-line pt-3"><h4 className="mb-2 font-semibold">{ar?"المهارات الأربع":"Four skills"}</h4><div className="grid gap-2 sm:grid-cols-2">{active.skills.map(s=><div key={s.id} className="rounded-xl bg-panel2 p-3"><div className="flex items-start justify-between gap-2"><b className="text-sm">{skillName(active.id,s,ar)}</b><Badge>{s.max} Lv.</Badge></div><p className="mt-1 text-xs text-muted">{localizedEffect(active.id,s,ar)}</p><p className="mt-1 text-[10px] text-muted">{ar?"تفتح عند: ": "Unlock: "}{ar?CLASS_NAMES_AR[CLASS_NAMES.indexOf(s.unlock)===-1?0:CLASS_NAMES.indexOf(s.unlock)]:s.unlock}</p><Field label={ar?"مستوى المهارة الحالي":"Current skill level"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={draft.skills?.[s.id]??0} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,skills:{...draft.skills,[s.id]:Math.max(0,Math.min(s.max,Number(e.target.value)))}}}))}>{Array.from({length:s.max+1},(_,i)=><option key={i} value={i}>{i===0?(ar?"غير مفعلة":"Not learned"):"Lv. "+i}</option>)}</select></Field></div>)}</div></div>
   <div className="border-t border-line pt-3"><h4 className="mb-2 font-semibold">{ar?"أبحاث الماستر":"Master Research"}</h4><p className="mb-2 text-xs text-muted">{ar?"تُفتح عند الوصول إلى Kindred Soul. الحد الأقصى 1,000 مستوى و25,000 Master Emblems.":"Unlocks at Kindred Soul. Maximum 1,000 levels and 25,000 Master Emblems."}</p><div className="grid gap-2 sm:grid-cols-2"><Field label={ar?"مستوى البحث الحالي":"Current research level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={researchNow} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,research_level:Number(e.target.value)}}))}>{[...new Set([...RESEARCH_LEVELS,researchNow])].sort((a,b)=>a-b).map(level=><option key={level} value={level}>{level}</option>)}</select></Field><Field label={ar?"هدف البحث":"Target research level"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={researchTarget} onChange={e=>setDrafts(p=>({...p,[active.id]:{...draft,target_research_level:Number(e.target.value)}}))}>{[...new Set([...RESEARCH_LEVELS,researchTarget])].sort((a,b)=>a-b).map(level=><option key={level} value={level}>{level}</option>)}</select></Field></div><div className="mt-2 rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"Emblems المطلوبة للبحث":"Research Emblems required"}</p><b>{nf(researchEmblems)}</b></div></div>
   <div className="flex justify-end"><Button variant="primary" disabled={mutation.isPending||!q.isSuccess||!buildingPlans.isSuccess} onClick={()=>mutation.mutate(active)}>{mutation.isPending?(ar?"جارٍ الحفظ":"Saving…"):(ar?"حفظ بيانات "+active.name:"Save "+active.name)}</Button></div>
  </Card>
  <Card className="space-y-3">
   <div><h3 className="font-semibold">{ar?"حاسبة ترقية المهارات":"Skill Upgrade Calculator"}</h3><p className="text-xs text-muted">{ar?"الحاسبة تقرأ مستوى المهارة المحفوظ تلقائيًا. اختَر المستوى الذي تريد ترقيته إليه فقط؛ لن تفترض الوصول للماكس أو تطلب ترقية كل المستويات.":"The calculator reads each saved skill level automatically. Choose only the target level you want; it will not assume a max-level upgrade."}</p></div>
   <div className="grid gap-2 sm:grid-cols-2"><Field label={ar?"الماستر":"Master"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={selected} onChange={e=>setSelected(e.target.value)}>{MASTERS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></Field><Field label={ar?"المهارة":"Skill"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={calcSkill} onChange={e=>setCalcSkill(e.target.value)}>{active.skills.map(s=><option key={s.id} value={s.id}>{skillName(active.id,s,ar)}</option>)}</select></Field></div>
   <div className="grid gap-2 sm:grid-cols-2"><Field label={ar?"المستوى الحالي المحفوظ":"Saved current level"}><div className="flex h-10 items-center rounded-xl border border-line bg-panel2 px-3 font-semibold">{skillPower===0?(ar?"غير مفعلة":"Not learned"):"Lv. "+skillPower} / {skill.max}</div></Field><Field label={ar?"المستوى المطلوب يدويًا":"Choose target level"}><select className="h-10 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={skillTo} onChange={e=>setTo(e.target.value)}>{Array.from({length:skill.max-skillFrom+1},(_,i)=>skillFrom+i).map(level=><option key={level} value={level}>{level===0?(ar?"بدون ترقية":"No upgrade"):"Lv. "+level}</option>)}</select></Field></div>
   <div className="grid gap-2 sm:grid-cols-3"><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"الخطوات":"Upgrade steps"}</p><b>{skillTo-skillFrom}</b></div><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"المخطوطات المطلوبة":"Manuscripts required"}</p><b>{calculatedSkillCost===null?(ar?"غير متاحة":"Not available"):nf(calculatedSkillCost)}</b></div><div className="rounded-xl bg-panel2 p-3"><p className="text-xs text-muted">{ar?"مستوى المهارة الحالي":"Current skill level"}</p><b>{skillPower}/{skill.max}</b></div></div>
   {exactSkillCost===null&&<p className="text-xs text-amber-300">{ar?"جدول تكلفة هذه المهارة لم يُتحقق منه بالكامل في المراجع المتاحة. أدخل تكلفة المخطوطات لكل مستوى من اللعبة لحساب المجموع؛ لن أضع رقمًا تقديريًا على أنه مؤكد.":"This skill's full level-cost table is not yet verified in available references. Enter the in-game manuscript cost per level to calculate; no estimate is presented as confirmed."}</p>}
  </Card>
  <p className="text-[10px] text-muted">{ar?"المصادر المرجعية مجتمعية مع الاستناد إلى شرح نظام Masters الرسمي. اختلافات الإصدارات أو الممالك واردة؛ راجع شاشة اللعبة قبل إنفاق الموارد.":"Community reference data is cross-checked against the official Masters system help. Version/kingdom differences are possible; verify in-game before spending."}</p>
 </div>;
}
