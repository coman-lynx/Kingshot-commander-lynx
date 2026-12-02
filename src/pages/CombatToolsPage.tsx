import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, Target, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, EmptyState, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { supabase } from "../lib/supabase";

type RecordRow = { id: string; record_name: string; data: Record<string, unknown>; updated_at: string };
type Troop = "infantry" | "cavalry" | "archers";
const troopNames: Record<Troop, { en: string; ar: string }> = {
  infantry: { en: "Infantry", ar: "المشاة" },
  cavalry: { en: "Cavalry", ar: "الفرسان" },
  archers: { en: "Archers", ar: "الرماة" },
};
const trialFloors = [
  { key: "colosseum", en: "Colosseum", ar: "الكولوسيوم", stats: "Heroes · Hero Gear · Widgets", days: "Mon–Tue UTC", ratio: "50 / 10 / 40" },
  { key: "forest", en: "Forest of Life", ar: "غابة الحياة", stats: "Pets", days: "Wed–Thu UTC", ratio: "50 / 15 / 35" },
  { key: "crystal", en: "Crystal Cave", ar: "الكهف البلوري", stats: "Governor Charms", days: "Wed–Thu UTC", ratio: "60 / 20 / 20" },
  { key: "knowledge", en: "Knowledge Nexus", ar: "مركز المعرفة", stats: "Academy · War Academy", days: "Fri–Sat UTC", ratio: "50 / 20 / 30" },
  { key: "molten", en: "Molten Fort", ar: "القلعة المنصهرة", stats: "Governor Gear", days: "Fri–Sat UTC", ratio: "60 / 15 / 25" },
  { key: "radiation", en: "Radiant Spire", ar: "البرج المشع", stats: "Almost all account stats", days: "Sun UTC", ratio: "50 / 15 / 35" },
] as const;

function useSavedRecords(accountId: string | undefined, category: string) {
  return useQuery({
    queryKey: ["records", accountId, category],
    enabled: !!accountId,
    queryFn: async () => {
      const { data, error } = await supabase.from("account_records").select("id,record_name,data,updated_at")
        .eq("account_id", accountId!).eq("category", category).order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as RecordRow[];
    },
  });
}

function useSaveRecord(accountId: string, category: string, recordName: string, data: Record<string, unknown>, onSaved?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data: existing, error: findError } = await supabase.from("account_records").select("id")
        .eq("account_id", accountId).eq("category", category).eq("record_name", recordName).maybeSingle();
      if (findError) throw findError;
      const result = existing
        ? await supabase.from("account_records").update({ data }).eq("id", existing.id).eq("account_id", accountId)
        : await supabase.from("account_records").insert({ account_id: accountId, category, record_name: recordName, data });
      if (result.error) throw result.error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["records", accountId, category] });
      toast.success("Saved");
      onSaved?.();
    },
    onError: (error) => toast.error(error.message),
  });
}

function makeSplits(step = 5) {
  const splits: { infantry: number; cavalry: number; archers: number; label: string }[] = [];
  for (let infantry = 0; infantry <= 100; infantry += step) {
    for (let cavalry = 0; cavalry <= 100 - infantry; cavalry += step) {
      const archers = 100 - infantry - cavalry;
      splits.push({ infantry, cavalry, archers, label: `${infantry} / ${cavalry} / ${archers}` });
    }
  }
  return splits;
}
const TRIAL_SPLITS = makeSplits();

function numberValue(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function FormationBuilderPage() {
  const { activeAccount, language, t } = useAppContext();
  const ar = language === "ar";
  const q = useSavedRecords(activeAccount?.id, "formations");
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("attack");
  const [infantry, setInfantry] = useState("50");
  const [cavalry, setCavalry] = useState("10");
  const [archers, setArchers] = useState("40");
  const [marchSize, setMarchSize] = useState("");
  const [notes, setNotes] = useState("");
  const total = numberValue(infantry) + numberValue(cavalry) + numberValue(archers);
  const valid = [infantry, cavalry, archers].every(v => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100) && total === 100;
  const save = useSaveRecord(activeAccount?.id ?? "", "formations", "Bear Hunt: " + name.trim() + " · " + attemptStamp, {
    purpose, ratios: { infantry: numberValue(infantry), cavalry: numberValue(cavalry), archers: numberValue(archers) },
    march_size: marchSize.trim() ? numberValue(marchSize) : null, notes: notes.trim(), updated_at: new Date().toISOString(),
  }, () => { setName(""); setNotes(""); });
  const saved = (q.data ?? []).filter(row => (row.data as any).tool !== "bear_hunt");
  const load = (row: RecordRow) => {
    const d = row.data as any;
    setName(row.record_name); setPurpose(String(d.purpose ?? "attack"));
    setInfantry(String(d.ratios?.infantry ?? 0)); setCavalry(String(d.ratios?.cavalry ?? 0));
    setArchers(String(d.ratios?.archers ?? 0)); setMarchSize(d.march_size == null ? "" : String(d.march_size));
    setNotes(String(d.notes ?? ""));
  };
  if (!activeAccount) return <EmptyState title={t("selectAccountFirst")} />;
  return <div className="space-y-4">
    <div><h2 className="text-xl font-bold">{ar ? "منشئ التشكيلات" : "Formations Builder"}</h2>
      <p className="mt-1 text-sm text-muted">{ar ? "كوّن نسب القوات واحفظ تشكيلات منفصلة للهجوم والدفاع والتجمعات. لا توجد نسب مثالية مفترضة." : "Build troop ratios and save separate attack, defense, and rally formations. No ideal ratio is assumed."}</p></div>
    <Card className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><Field label={ar ? "اسم التشكيل" : "Formation name"}><Input value={name} onChange={e => setName(e.target.value)} placeholder={ar ? "مثال: هجوم رئيسي" : "e.g. Main attack"} /></Field>
        <Field label={ar ? "الاستخدام" : "Purpose"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={purpose} onChange={e => setPurpose(e.target.value)}><option value="attack">{ar ? "هجوم" : "Attack"}</option><option value="defense">{ar ? "دفاع" : "Defense"}</option><option value="rally">{ar ? "تجمع" : "Rally"}</option><option value="custom">{ar ? "مخصص" : "Custom"}</option></select></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {([{key:"infantry",value:infantry,set:setInfantry},{key:"cavalry",value:cavalry,set:setCavalry},{key:"archers",value:archers,set:setArchers}] as const).map(x=><Field key={x.key} label={ar ? troopNames[x.key].ar : troopNames[x.key].en}><Input type="number" min="0" max="100" value={x.value} onChange={e=>x.set(e.target.value)} /></Field>)}
      </div>
      <div className="rounded-xl bg-panel2 p-3">
        <div className="flex items-center justify-between text-sm"><span>{ar ? "إجمالي النسب" : "Ratio total"}</span><b className={total===100?"text-emerald-400":"text-amber-300"}>{total}%</b></div>
        <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-panel3"><div className="bg-slate-400" style={{width:`${Math.max(0,numberValue(infantry))}%`}}/><div className="bg-amber-400" style={{width:`${Math.max(0,numberValue(cavalry))}%`}}/><div className="bg-sky-400" style={{width:`${Math.max(0,numberValue(archers))}%`}}/></div>
        <p className="mt-2 text-xs text-muted">{valid ? (ar ? "النسب متوازنة وتساوي 100%." : "Ratios are valid and total 100%.") : (ar ? "لازم مجموع النسب يساوي 100%، وكل نسبة بين 0 و100." : "Ratios must total exactly 100%, with each value between 0 and 100.")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2"><Field label={ar ? "حجم المسيرة (اختياري)" : "March size (optional)"}><Input type="number" min="1" value={marchSize} onChange={e=>setMarchSize(e.target.value)} /></Field><Field label={ar ? "ملاحظات" : "Notes"}><Input value={notes} onChange={e=>setNotes(e.target.value)} /></Field></div>
      <div className="flex justify-end"><Button variant="primary" disabled={!name.trim() || !valid || save.isPending} onClick={()=>save.mutate()}><Shield size={16}/>{ar ? "حفظ التشكيل" : "Save formation"}</Button></div>
    </Card>
    <div><h3 className="mb-2 font-bold">{ar ? "تشكيلات الحساب المحفوظة" : "Saved account formations"}</h3>
      {q.isLoading ? <p className="text-sm text-muted">{t("loading")}</p> : saved.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{saved.map(row=><Card key={row.id}>
        <div className="flex items-start justify-between gap-2"><div><b>{row.record_name}</b><p className="text-xs text-muted">{String((row.data as any).purpose ?? "custom")}</p></div><Badge>{numberValue((row.data as any).ratios?.infantry)} / {numberValue((row.data as any).ratios?.cavalry)} / {numberValue((row.data as any).ratios?.archers)}</Badge></div>
        <Button className="mt-3 w-full" onClick={()=>load(row)}>{ar ? "تحميل للتعديل" : "Load to edit"}</Button>
      </Card>)}</div> : <EmptyState title={ar ? "لا توجد تشكيلات محفوظة" : "No saved formations"} />}</div>
  </div>;
}

export function BearHuntPlannerPage() {
  const { activeAccount, language, t } = useAppContext();
  const ar = language === "ar";
  const q = useSavedRecords(activeAccount?.id, "formations");
  const [name, setName] = useState("Attempt 1");
  const [marchSize, setMarchSize] = useState("");
  const [infantry, setInfantry] = useState("");
  const [cavalry, setCavalry] = useState("");
  const [archers, setArchers] = useState("");
  const [rallySize, setRallySize] = useState("");
  const [observedScore, setObservedScore] = useState("");
  const [heroLineup, setHeroLineup] = useState("");
  const [notes, setNotes] = useState("");
  const [attemptStamp, setAttemptStamp] = useState(() => new Date().toISOString());
  const total = numberValue(infantry) + numberValue(cavalry) + numberValue(archers);
  const countValid = [infantry,cavalry,archers].every(v=>v.trim()!=="" && Number(v)>=0) && total>0;
  const derived = countValid && marchSize.trim() && Number(marchSize)>0
    ? { infantry: Math.floor(Number(marchSize)*numberValue(infantry)/total), cavalry: Math.floor(Number(marchSize)*numberValue(cavalry)/total) }
    : null;
  const counts = derived ? { infantry: derived.infantry, cavalry: derived.cavalry, archers: Math.max(0,Number(marchSize)-derived.infantry-derived.cavalry) } : null;
  const save = useSaveRecord(activeAccount?.id ?? "", "formations", "Bear Hunt: " + name.trim() + " · " + attemptStamp, {
    tool: "bear_hunt", troop_weights: { infantry:numberValue(infantry), cavalry:numberValue(cavalry), archers:numberValue(archers) },
    march_size: marchSize.trim()?numberValue(marchSize):null, rally_size:rallySize.trim()?numberValue(rallySize):null,
    observed_score:observedScore.trim()?numberValue(observedScore):null, hero_lineup:heroLineup.trim(), notes:notes.trim(), updated_at:new Date().toISOString(),
  }, () => setAttemptStamp(new Date().toISOString()));
  if (!activeAccount) return <EmptyState title={t("selectAccountFirst")} />;
  return <div className="space-y-4">
    <div><h2 className="text-xl font-bold">{ar ? "مخطط صيد الدب" : "Bear Hunt Planner"}</h2><p className="mt-1 text-sm text-muted">{ar ? "خطط لتوزيع المسيرة والتجمع وسجل نتائجك الفعلية لمقارنة المحاولات. لا نحسب نقاطًا افتراضية." : "Plan march composition and rally size, then record observed results to compare attempts. No fictional score formula is used."}</p></div>
    <Card className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"اسم الخطة":"Plan name"}><Input value={name} onChange={e=>setName(e.target.value)}/></Field><Field label={ar?"حجم المسيرة":"March size"}><Input type="number" min="1" value={marchSize} onChange={e=>setMarchSize(e.target.value)}/></Field></div>
      <p className="text-sm font-semibold">{ar?"أوزان توزيع القوات (نسبية)":"Troop allocation weights (relative)"}</p>
      <div className="grid gap-3 sm:grid-cols-3">{([{key:"infantry",value:infantry,set:setInfantry},{key:"cavalry",value:cavalry,set:setCavalry},{key:"archers",value:archers,set:setArchers}] as const).map(x=><Field key={x.key} label={ar?troopNames[x.key].ar:troopNames[x.key].en}><Input type="number" min="0" value={x.value} onChange={e=>x.set(e.target.value)}/></Field>)}</div>
      {counts && <div className="rounded-xl bg-panel2 p-3"><p className="text-sm font-semibold">{ar?"توزيع المسيرة المحسوب":"Calculated march allocation"}</p><div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">{(["infantry","cavalry","archers"] as const).map(k=><div key={k}><p className="text-muted">{ar?troopNames[k].ar:troopNames[k].en}</p><b className="text-base">{counts[k].toLocaleString()}</b></div>)}</div><p className="mt-2 text-[10px] text-muted">{ar?"تقسيم حسابي فقط بناءً على الأوزان التي أدخلتها، وليس توصية قتالية.":"Arithmetic allocation from your own weights; not a combat recommendation."}</p></div>}
      <Field label={ar?"الأبطال المشاركون (اختياري)":"Heroes used (optional)"}><Input value={heroLineup} onChange={e=>setHeroLineup(e.target.value)} placeholder={ar?"أسماء الأبطال بالترتيب":"Hero names in order"}/></Field>
      <div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"حجم التجمع (اختياري)":"Rally size (optional)"}><Input type="number" min="1" value={rallySize} onChange={e=>setRallySize(e.target.value)}/></Field><Field label={ar?"النقاط الفعلية المسجلة":"Observed score"}><Input type="number" min="0" value={observedScore} onChange={e=>setObservedScore(e.target.value)}/></Field></div>
      <Field label={ar?"ملاحظات / إعدادات القائد":"Notes / rally settings"}><Input value={notes} onChange={e=>setNotes(e.target.value)}/></Field>
      <div className="flex justify-end"><Button variant="primary" disabled={!name.trim() || !countValid || save.isPending} onClick={()=>save.mutate()}><Target size={16}/>{ar?"حفظ خطة الدب":"Save Bear plan"}</Button></div>
    </Card>
    <div><h3 className="mb-2 font-bold">{ar?"الخطط والنتائج المحفوظة":"Saved plans and results"}</h3>{q.isLoading?<p className="text-sm text-muted">{t("loading")}</p>:q.data?.filter(r=>(r.data as any).tool==="bear_hunt").length?<div className="grid gap-2 sm:grid-cols-2">{[...q.data.filter(r=>(r.data as any).tool==="bear_hunt")].sort((a,b)=>numberValue((b.data as any).observed_score,-1)-numberValue((a.data as any).observed_score,-1)).map((r,i)=><Card key={r.id}><div className="flex justify-between gap-2"><div><b>{i+1}. {r.record_name}</b><p className="mt-1 text-xs text-muted">{String((r.data as any).hero_lineup||"—")}</p></div><Badge>{(r.data as any).observed_score==null?"—":Number((r.data as any).observed_score).toLocaleString()}</Badge></div><p className="mt-2 text-xs text-muted">{ar?"النقاط المسجلة فعليًا":"Observed score"} · {new Date(r.updated_at).toLocaleDateString()}</p><p className="mt-1 text-xs text-muted">{String((r.data as any).troop_weights?.infantry??0)} / {String((r.data as any).troop_weights?.cavalry??0)} / {String((r.data as any).troop_weights?.archers??0)}</p></Card>)}</div>:<EmptyState title={ar?"لا توجد نتائج محفوظة بعد":"No saved Bear Hunt results yet"}/>}</div>
  </div>;
}

export function MysticTrialsPlannerPage() {
  const { activeAccount, language, t } = useAppContext();
  const ar = language === "ar";
  const q = useSavedRecords(activeAccount?.id, "mystery_trials");
  const [values, setValues] = useState<Record<string,string>>({});
  const [notes, setNotes] = useState("");
  const [trialKey, setTrialKey] = useState("molten");
  const [trialStage, setTrialStage] = useState("1-1");
  const [trialSplit, setTrialSplit] = useState("50 / 20 / 30");
  const [trialOutcome, setTrialOutcome] = useState("win");
  const [trialTroops, setTrialTroops] = useState("150000");
  const [trialStamp, setTrialStamp] = useState(() => new Date().toISOString());
  const saved = q.data ?? [];
  const current = saved.find(r=>r.record_name==="Mystic Trials Progress");
  const data = (current?.data ?? {}) as any;
  const trialRuns = saved.filter(r => (r.data as any).tool === "mystic_trial_empirical");
  const trialRunSave = useSaveRecord(activeAccount?.id ?? "", "mystery_trials", `Trial ${trialKey} ${trialStage} ${trialStamp}`, {
    tool: "mystic_trial_empirical", trial: trialKey, stage: trialStage, split: trialSplit, outcome: trialOutcome,
    troops: Math.max(0, numberValue(trialTroops)), recorded_at: trialStamp,
  }, () => setTrialStamp(new Date().toISOString()));
  const splitStats = TRIAL_SPLITS.map(split => {
    const matches = trialRuns.filter(r => {
      const d = r.data as any;
      return d.trial === trialKey && d.stage === trialStage && d.split === split.label;
    });
    const wins = matches.filter(r => (r.data as any).outcome === "win").length;
    return { ...split, matches: matches.length, wins, rate: matches.length ? wins / matches.length : -1 };
  }).filter(s => s.matches > 0).sort((a,b) => b.rate - a.rate || b.matches - a.matches);
  const save = useSaveRecord(activeAccount?.id ?? "", "mystery_trials", "Mystic Trials Progress", {
    floors: Object.fromEntries(trialFloors.map(f=>[f.key, {
      completed: Math.max(0,numberValue(values[f.key] ?? data.floors?.[f.key]?.completed)),
      best_stage: Math.max(0,numberValue(values[f.key+"_best"] ?? data.floors?.[f.key]?.best_stage)),
    }])),
    notes: notes.trim() || String(data.notes ?? ""), updated_at: new Date().toISOString(),
  });
  const totalCompleted = trialFloors.reduce((sum,f)=>sum+Math.max(0,numberValue(values[f.key] ?? data.floors?.[f.key]?.completed)),0);
  const bestTotal = trialFloors.reduce((sum,f)=>sum+Math.max(0,numberValue(values[f.key+"_best"] ?? data.floors?.[f.key]?.best_stage)),0);
  if (!activeAccount) return <EmptyState title={t("selectAccountFirst")} />;
  return <div className="space-y-4">
    <div><h2 className="text-xl font-bold">{ar?"مخطط الاختبارات الغامضة":"Mystic Trials Planner"}</h2><p className="mt-1 text-sm text-muted">{ar?"تابع التقدم في الأبراج الستة واحفظ أفضل مرحلة وصلت لها. حقول التقدم يدوية؛ لا توجد توصيات تشكيل تلقائية قبل توثيق بيانات المراحل ومتطلبات كل مرحلة." : "Track progress across all six towers and save your best stage. Progress is manual; formation recommendations are withheld until stage requirements are verified."}</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><Card><p className="text-xs text-muted">{ar?"مجموع المراحل المنجزة":"Total completed stages"}</p><p className="mt-1 text-2xl font-bold tabular-nums">{totalCompleted.toLocaleString()}</p></Card><Card><p className="text-xs text-muted">{ar?"مجموع أفضل المراحل":"Combined best-stage entries"}</p><p className="mt-1 text-2xl font-bold tabular-nums">{bestTotal.toLocaleString()}</p></Card></div>
    <Card className="space-y-3"><div className="grid gap-2 sm:grid-cols-2">{trialFloors.map(f=><div key={f.key} className="rounded-xl border border-line p-3"><b className="text-sm">{ar?f.ar:f.en}</b><p className="mt-1 text-[10px] text-muted">{f.stats} · {f.days}</p><p className="mt-1 text-[10px] text-gold">{ar?"نسبة بداية مقترحة (مش أفضل تشكيل مضمون): ":"Suggested starting split (not guaranteed best): "}{f.ratio}</p><div className="mt-2 grid grid-cols-2 gap-2"><Field label={ar?"مراحل مكتملة":"Completed"}><Input type="number" min="0" value={values[f.key] ?? String(data.floors?.[f.key]?.completed ?? "")} onChange={e=>setValues(p=>({...p,[f.key]:e.target.value}))}/></Field><Field label={ar?"أفضل مرحلة":"Best stage"}><Input type="number" min="0" value={values[f.key+"_best"] ?? String(data.floors?.[f.key]?.best_stage ?? "")} onChange={e=>setValues(p=>({...p,[f.key+"_best"]:e.target.value}))}/></Field></div></div>)}</div>
      <Field label={ar?"ملاحظات عامة":"Notes"}><Input value={notes} onChange={e=>setNotes(e.target.value)}/></Field>
      <div className="flex justify-end"><Button variant="primary" disabled={save.isPending} onClick={()=>save.mutate()}><Trophy size={16}/>{ar?"حفظ التقدم":"Save progress"}</Button></div>
    </Card>
    <Card className="space-y-3"><div><h3 className="font-bold">{ar?"اختبار التشكيلات وتسجيل النتائج الفعلية":"Formation testing & observed results"}</h3><p className="mt-1 text-xs text-muted">{ar?"اختر المرحلة والتشكيل، ثم سجّل فوز أو خسارة بعد المحاولة داخل اللعبة. الأداة تختبر 231 توزيعًا ممكنًا بخطوات 5%، لكنها ترتب فقط التوزيعات التي سجلت لها نتائج فعلية؛ لا تحاكي معركة غير موثقة.":"Choose a stage and split, then log the actual in-game win/loss. The tool enumerates all 231 five-percent splits, but ranks only splits with observed results; it does not simulate undocumented battle mechanics."}</p></div>
      <div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"البرج":"Trial"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={trialKey} onChange={e=>setTrialKey(e.target.value)}>{trialFloors.map(f=><option key={f.key} value={f.key}>{ar?f.ar:f.en}</option>)}</select></Field><Field label={ar?"المرحلة":"Stage"}><Input value={trialStage} onChange={e=>setTrialStage(e.target.value)} placeholder="1-1"/></Field><Field label={ar?"توزيع القوات":"Troop split"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={trialSplit} onChange={e=>setTrialSplit(e.target.value)}>{TRIAL_SPLITS.map(s=><option key={s.label} value={s.label}>{s.label}</option>)}</select></Field><Field label={ar?"عدد القوات (اختياري)":"Troop count (optional)"}><Input type="number" min="0" value={trialTroops} onChange={e=>setTrialTroops(e.target.value)}/></Field><Field label={ar?"نتيجة المحاولة":"Attempt result"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={trialOutcome} onChange={e=>setTrialOutcome(e.target.value)}><option value="win">{ar?"فوز":"Win"}</option><option value="loss">{ar?"خسارة":"Loss"}</option></select></Field></div>
      <div className="flex justify-end"><Button variant="primary" disabled={!trialStage.trim()||trialRunSave.isPending} onClick={()=>trialRunSave.mutate()}>{ar?"حفظ نتيجة المحاولة":"Save observed result"}</Button></div>
      <div><p className="mb-2 text-sm font-semibold">{ar?"أفضل التشكيلات حسب سجلاتك لهذه المرحلة":"Your best observed splits for this stage"}</p>{splitStats.length?<div className="space-y-2">{splitStats.slice(0,8).map(s=><div key={s.label} className="flex items-center justify-between rounded-lg bg-panel2 p-2 text-sm"><b>{s.label}</b><span>{s.wins}/{s.matches} · {Math.round(s.rate*100)}%</span></div>)}</div>:<p className="text-xs text-muted">{ar?"لم تسجل نتائج لهذه المرحلة بعد.":"No outcomes logged for this stage yet."}</p>}</div>
      <p className="text-[10px] text-muted">{ar?"تنبيه: نسبة الفوز هنا نسبة تجريبية من محاولاتك المسجلة وليست احتمال فوز إحصائي مضمون.":"Note: this is your observed win rate, not a guaranteed statistical win probability."}</p>
    </Card>
    <div><h3 className="mb-2 font-bold">{ar?"سجلات الاختبارات السابقة":"Previous trial records"}</h3>{saved.filter(r=>r.record_name!=="Mystic Trials Progress" && (r.data as any).tool!=="mystic_trial_empirical").length?<div className="space-y-2">{saved.filter(r=>r.record_name!=="Mystic Trials Progress" && (r.data as any).tool!=="mystic_trial_empirical").map(r=><Card key={r.id}><div className="flex justify-between"><b>{r.record_name}</b><span className="text-xs text-muted">{new Date(r.updated_at).toLocaleDateString()}</span></div><p className="mt-1 text-xs text-muted">{String((r.data as any).value ?? "")}</p></Card>)}</div>:<p className="text-xs text-muted">{ar?"سيظل أي سجل سابق محفوظًا كما هو.":"Existing tracker records remain preserved."}</p>}</div>
  </div>;
}
