import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, EmptyState, Field, Input } from "../components/ui";
import { useAppContext } from "../lib/app-context";
import { supabase } from "../lib/supabase";
import { makeTrialSplits, isValidTrialStage, isValidTrialTroopCount, isValidTrialProgress } from "../lib/mystic-trials.js";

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
  { key: "knowledge", en: "Knowledge Center", ar: "مركز المعرفة", stats: "Academy · War Academy", days: "Fri–Sat UTC", ratio: "50 / 20 / 30" },
  { key: "molten", en: "Molten Fortress", ar: "القلعة المنصهرة", stats: "Governor Gear", days: "Fri–Sat UTC", ratio: "60 / 15 / 25" },
  { key: "radiation", en: "Radiation Tower", ar: "برج الإشعاع", stats: "Almost all account stats", days: "Sun UTC", ratio: "50 / 15 / 35" },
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

function useSaveRecord(accountId: string, category: string, recordName: string, data: Record<string, unknown>, onSaved?: () => void, successMessage = "Saved") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data: existing, error: findError } = await supabase.from("account_records").select("id")
        .eq("account_id", accountId).eq("category", category).eq("record_name", recordName).maybeSingle();
      if (findError) throw findError;
      const result = existing
        ? await supabase.from("account_records").update({ data }).eq("id", existing.id).eq("account_id", accountId).select("id").maybeSingle()
        : await supabase.from("account_records").insert({ account_id: accountId, category, record_name: recordName, data }).select("id").single();
      if (result.error) throw result.error;
      if (!result.data?.id) throw new Error("The database did not confirm this save.");
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["records", accountId, category] });
      toast.success(successMessage);
      onSaved?.();
    },
    onError: (error) => toast.error(error.message),
  });
}

const TRIAL_SPLITS = makeTrialSplits(5);

function numberValue(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function FormationBuilderPage() {
  const { activeAccount, language, t } = useAppContext();
  const ar = language === "ar";
  const qc = useQueryClient();
  const q = useSavedRecords(activeAccount?.id, "formations");
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("attack");
  const [infantry, setInfantry] = useState("50");
  const [cavalry, setCavalry] = useState("10");
  const [archers, setArchers] = useState("40");
  const [marchSize, setMarchSize] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftAccountId,setDraftAccountId]=useState<string|null>(activeAccount?.id??null);
  const [compareLeftId,setCompareLeftId]=useState("");
  const [compareRightId,setCompareRightId]=useState("");
  const [zoom,setZoom]=useState("100");

  useEffect(()=>{
    setName("");setPurpose("attack");setInfantry("50");setCavalry("10");setArchers("40");
    setMarchSize("");setNotes("");setEditingId(null);setDraftAccountId(activeAccount?.id??null);
    setCompareLeftId("");setCompareRightId("");
  },[activeAccount?.id]);

  const total = numberValue(infantry) + numberValue(cavalry) + numberValue(archers);
  const valid = [infantry, cavalry, archers].every(v => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100)
    && total === 100 && (marchSize.trim()==="" || (Number.isInteger(Number(marchSize)) && Number(marchSize)>0));
  const saved = (q.data ?? []).filter(row => (row.data as any).tool !== "bear_hunt");
  useEffect(()=>{
    if(!q.data)return;
    const list=q.data.filter(row=>(row.data as any).tool!=="bear_hunt");
    setCompareLeftId(current=>list.some(row=>row.id===current)?current:(list[0]?.id??""));
    setCompareRightId(current=>list.some(row=>row.id===current)&&current!==list[0]?.id?current:(list[1]?.id??list[0]?.id??""));
  },[q.data]);

  const resetEditor=()=>{
    setName("");setPurpose("attack");setInfantry("50");setCavalry("10");setArchers("40");
    setMarchSize("");setNotes("");setEditingId(null);
  };
  const save=useMutation({
    mutationFn:async()=>{
      if(!activeAccount)throw new Error("No active account.");
      if(!name.trim()||!valid)throw new Error(ar?"راجع اسم التشكيل والنسب قبل الحفظ.":"Check the formation name and ratios before saving.");
      const data={
        purpose,ratios:{infantry:numberValue(infantry),cavalry:numberValue(cavalry),archers:numberValue(archers)},
        march_size:marchSize.trim()?numberValue(marchSize):null,notes:notes.trim(),updated_at:new Date().toISOString(),
      };
      if(editingId){
        const {data:updated,error}=await supabase.from("account_records").update({record_name:name.trim(),data})
          .eq("id",editingId).eq("account_id",activeAccount.id).eq("category","formations").select("id").maybeSingle();
        if(error)throw error;
        if(!updated?.id)throw new Error(ar?"لم يتم العثور على التشكيل المراد تعديله.":"The formation to edit was not found.");
      }else{
        const {data:inserted,error}=await supabase.from("account_records").insert({
          account_id:activeAccount.id,category:"formations",record_name:name.trim(),data,
        }).select("id").single();
        if(error)throw error;
        if(!inserted?.id)throw new Error("The database did not confirm this save.");
      }
    },
    onSuccess:async()=>{
      await qc.invalidateQueries({queryKey:["records",activeAccount?.id,"formations"]});
      toast.success(editingId?(ar?"تم تحديث التشكيل":"Formation updated"):(ar?"تم حفظ التشكيل":"Formation saved"));
      resetEditor();
    },
    onError:error=>toast.error(error.message),
  });

  const load=(row:RecordRow)=>{
    const d=row.data as any;
    setEditingId(row.id);setName(row.record_name);setPurpose(String(d.purpose??"attack"));
    setInfantry(String(d.ratios?.infantry??0));setCavalry(String(d.ratios?.cavalry??0));
    setArchers(String(d.ratios?.archers??0));setMarchSize(d.march_size==null?"":String(d.march_size));
    setNotes(String(d.notes??""));
    document.getElementById("formation-editor")?.scrollIntoView({behavior:"smooth",block:"start"});
  };
  const left=saved.find(row=>row.id===compareLeftId);
  const right=saved.find(row=>row.id===compareRightId);
  const renderCompare=(row:RecordRow)=>{
    const d=row.data as any;
    const ratios={infantry:numberValue(d.ratios?.infantry),cavalry:numberValue(d.ratios?.cavalry),archers:numberValue(d.ratios?.archers)};
    return <Card className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{row.record_name}</b><p className="text-xs text-muted">{String(d.purpose??"custom")}</p></div><Badge>{ratios.infantry} / {ratios.cavalry} / {ratios.archers}</Badge></div>
      {(["infantry","cavalry","archers"] as Troop[]).map(key=><div key={key} className="space-y-1">
        <div className="flex justify-between text-xs"><span>{ar?troopNames[key].ar:troopNames[key].en}</span><b>{ratios[key]}%</b></div>
        <div className="h-3 overflow-hidden rounded-full bg-panel3"><div className={key==="infantry"?"h-full bg-slate-400":key==="cavalry"?"h-full bg-amber-400":"h-full bg-sky-400"} style={{width:`${ratios[key]}%`}}/></div>
      </div>)}
      <div className="grid grid-cols-2 gap-2 text-xs text-muted">
        <span>{ar?"حجم المسيرة":"March size"}</span><b className="text-right">{d.march_size?Number(d.march_size).toLocaleString():"—"}</b>
        <span>{ar?"ملاحظات":"Notes"}</span><span className="text-right">{String(d.notes??"—")}</span>
      </div>
    </Card>;
  };

  if (!activeAccount) return <EmptyState title={t("selectAccountFirst")} />;
  return <div className="space-y-4">
    <div><h2 className="text-xl font-bold">{ar ? "منشئ التشكيلات" : "Formations Builder"}</h2>
      <p className="mt-1 text-sm text-muted">{ar ? "أنشئ تشكيلاتك، عدّلها، وقارن أي تشكيلين جنبًا إلى جنب." : "Create and edit formations, then compare any two side by side."}</p></div>
    <Card id="formation-editor" className="space-y-4">
      <div className="flex items-center justify-between gap-2"><h3 className="font-bold">{editingId?(ar?"تعديل التشكيل":"Edit formation"):(ar?"تشكيل جديد":"New formation")}</h3>{editingId&&<Button variant="secondary" onClick={resetEditor}>{ar?"إلغاء التعديل":"Cancel edit"}</Button>}</div>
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
      <div className="flex justify-end"><Button variant="primary" disabled={!q.isSuccess || draftAccountId!==activeAccount?.id || !name.trim() || !valid || save.isPending} onClick={()=>save.mutate()}><Shield size={16}/>{editingId?(ar?"تحديث التشكيل":"Update formation"):(ar ? "حفظ التشكيل" : "Save formation")}</Button></div>
    </Card>
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">{ar?"مقارنة تشكيل ضد تشكيل":"Formation vs formation"}</h3><p className="text-xs text-muted">{ar?"اختر تشكيلين وشاهد فرق نسب القوات. تحكم في التكبير لتفاصيل أوضح.":"Select two formations and compare their troop ratios. Adjust zoom for a closer view."}</p></div>
        <Field label={ar?"التكبير":"Zoom"}><div className="flex items-center gap-2"><Button size="sm" variant="secondary" onClick={()=>setZoom(String(Math.max(80,Number(zoom)-10)))}>−</Button><input aria-label={ar?"نسبة التكبير":"Zoom percentage"} className="w-24 accent-amber-400" type="range" min="80" max="140" step="10" value={zoom} onChange={e=>setZoom(e.target.value)}/><Button size="sm" variant="secondary" onClick={()=>setZoom(String(Math.min(140,Number(zoom)+10)))}>+</Button><span className="w-12 text-xs tabular-nums">{zoom}%</span></div></Field>
      </div>
      {saved.length<2?<p className="text-sm text-muted">{ar?"احفظ تشكيلين على الأقل لبدء المقارنة.":"Save at least two formations to start comparing."}</p>:<>
        <div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"التشكيل الأول":"Formation A"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={compareLeftId} onChange={e=>setCompareLeftId(e.target.value)}>{saved.map(row=><option key={row.id} value={row.id}>{row.record_name}</option>)}</select></Field><Field label={ar?"التشكيل الثاني":"Formation B"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={compareRightId} onChange={e=>setCompareRightId(e.target.value)}>{saved.map(row=><option key={row.id} value={row.id}>{row.record_name}</option>)}</select></Field></div>
        <div className="overflow-x-auto rounded-xl bg-panel2 p-2"><div className="grid min-w-[520px] grid-cols-2 gap-3 transition-transform" style={{transform:`scale(${Number(zoom)/100})`,transformOrigin:"top center",width:`${10000/Number(zoom)}%`}}>{left&&renderCompare(left)}{right&&renderCompare(right)}</div></div>
        {left&&right&&<div className="grid grid-cols-3 gap-2 text-center text-xs">{(["infantry","cavalry","archers"] as Troop[]).map(key=>{const delta=numberValue((right.data as any).ratios?.[key])-numberValue((left.data as any).ratios?.[key]);return <div key={key} className="rounded-lg border border-line p-2"><p className="text-muted">{ar?troopNames[key].ar:troopNames[key].en}</p><b className={delta>0?"text-emerald-400":delta<0?"text-amber-300":""}>{delta>0?"+":""}{delta}%</b></div>})}</div>}
      </>}
    </Card>
    <div><h3 className="mb-2 font-bold">{ar ? "تشكيلات الحساب المحفوظة" : "Saved account formations"}</h3>
      {q.isLoading ? <p className="text-sm text-muted">{t("loading")}</p> : saved.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{saved.map(row=><Card key={row.id}>
        <div className="flex items-start justify-between gap-2"><div><b>{row.record_name}</b><p className="text-xs text-muted">{String((row.data as any).purpose ?? "custom")}</p></div><Badge>{numberValue((row.data as any).ratios?.infantry)} / {numberValue((row.data as any).ratios?.cavalry)} / {numberValue((row.data as any).ratios?.archers)}</Badge></div>
        <Button className="mt-3 w-full" onClick={()=>load(row)}>{ar ? "تعديل" : "Edit"}</Button>
      </Card>)}</div> : <EmptyState title={ar ? "لا توجد تشكيلات محفوظة" : "No saved formations"} />}</div>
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
  const [trialStamp, setTrialStamp] = useState(() => new Date().toISOString());const [draftAccountId,setDraftAccountId]=useState<string|null>(activeAccount?.id??null);
  useEffect(()=>{setValues({});setNotes("");setTrialKey("molten");setTrialStage("1-1");setTrialSplit("50 / 20 / 30");setTrialOutcome("win");setTrialTroops("150000");setTrialStamp(new Date().toISOString());setDraftAccountId(activeAccount?.id??null);},[activeAccount?.id]);
  const saved = q.data ?? [];
  const current = saved.find(r=>r.record_name==="Mystic Trials Progress");
  const data = (current?.data ?? {}) as any;
  const trialRuns = saved.filter(r => (r.data as any).tool === "mystic_trial_empirical");
  const trialRunSave = useSaveRecord(activeAccount?.id ?? "", "mystery_trials", `Trial ${trialKey} ${trialStage.trim()} ${trialStamp}`, {
    tool: "mystic_trial_empirical", trial: trialKey, stage: trialStage.trim(), split: trialSplit, outcome: trialOutcome,
    troops: Math.max(0, numberValue(trialTroops)), recorded_at: trialStamp,
  }, () => setTrialStamp(new Date().toISOString()), ar?"تم حفظ سجل المحاولة":"Trial run saved");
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
      best_stage: String(values[f.key+"_best"] ?? data.floors?.[f.key]?.best_stage ?? "").trim(),
    }])),
    notes: notes.trim() || String(data.notes ?? ""), updated_at: new Date().toISOString(),
  }, undefined, ar?"تم حفظ تقدم الاختبارات":"Mystic Trials progress saved");
  const totalCompleted = trialFloors.reduce((sum,f)=>sum+Math.max(0,numberValue(values[f.key] ?? data.floors?.[f.key]?.completed)),0);
  const bestTotal = trialFloors.filter(f=>String(values[f.key+"_best"] ?? data.floors?.[f.key]?.best_stage ?? "").trim()!=="").length;
  const progressValid = trialFloors.every(f =>
    isValidTrialProgress(values[f.key] ?? data.floors?.[f.key]?.completed ?? 0)
    && (String(values[f.key+"_best"] ?? data.floors?.[f.key]?.best_stage ?? "").trim()==="" || isValidTrialStage(String(values[f.key+"_best"] ?? data.floors?.[f.key]?.best_stage ?? "")))
  );
  if (!activeAccount) return <EmptyState title={t("selectAccountFirst")} />;
  return <div className="space-y-4">
    <div><h2 className="text-xl font-bold">{ar?"مخطط الاختبارات الغامضة":"Mystic Trials Planner"}</h2><p className="mt-1 text-sm text-muted">{ar?"تابع التقدم في الأبراج الستة واحفظ أفضل مرحلة وصلت لها. حقول التقدم يدوية؛ لا توجد توصيات تشكيل تلقائية قبل توثيق بيانات المراحل ومتطلبات كل مرحلة." : "Track progress across all six towers and save your best stage. Progress is manual; formation recommendations are withheld until stage requirements are verified."}</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><Card><p className="text-xs text-muted">{ar?"مجموع المراحل المنجزة":"Total completed stages"}</p><p className="mt-1 text-2xl font-bold tabular-nums">{totalCompleted.toLocaleString()}</p></Card><Card><p className="text-xs text-muted">{ar?"عدد الأبراج المسجلة":"Towers with a best stage"}</p><p className="mt-1 text-2xl font-bold tabular-nums">{bestTotal.toLocaleString()}</p></Card></div>
    <Card className="space-y-3"><div className="grid gap-2 sm:grid-cols-2">{trialFloors.map(f=><div key={f.key} className="rounded-xl border border-line p-3"><b className="text-sm">{ar?f.ar:f.en}</b><p className="mt-1 text-[10px] text-muted">{f.stats} · {f.days}</p><p className="mt-1 text-[10px] text-gold">{ar?"نسبة بداية مقترحة (مش أفضل تشكيل مضمون): ":"Suggested starting split (not guaranteed best): "}{f.ratio}</p><div className="mt-2 grid grid-cols-2 gap-2"><Field label={ar?"مراحل مكتملة":"Completed"}><Input type="number" min="0" value={values[f.key] ?? String(data.floors?.[f.key]?.completed ?? "")} onChange={e=>setValues(p=>({...p,[f.key]:e.target.value}))}/></Field><Field label={ar?"أفضل مرحلة (مثال 48-3)":"Best stage (e.g. 48-3)"}><Input value={values[f.key+"_best"] ?? String(data.floors?.[f.key]?.best_stage ?? "")} placeholder="48-3" onChange={e=>setValues(p=>({...p,[f.key+"_best"]:e.target.value}))}/>{data.floors?.[f.key]?.best_stage_source==="MightPulse"&&<span className="text-[10px] text-emerald-400">{ar?"تمت المزامنة من MightPulse":"Synced from MightPulse"}</span>}</Field></div></div>)}</div>
      <Field label={ar?"ملاحظات عامة":"Notes"}><Input value={notes} onChange={e=>setNotes(e.target.value)}/></Field>
      <div className="flex justify-end"><Button variant="primary" disabled={!q.isSuccess||draftAccountId!==activeAccount?.id||save.isPending||!progressValid} onClick={()=>save.mutate()}><Trophy size={16}/>{ar?"حفظ التقدم":"Save progress"}</Button></div>
    </Card>
    <Card className="space-y-3"><div><h3 className="font-bold">{ar?"اختبار التشكيلات وتسجيل النتائج الفعلية":"Formation testing & observed results"}</h3><p className="mt-1 text-xs text-muted">{ar?"اختر المرحلة والتشكيل، ثم سجّل فوز أو خسارة بعد المحاولة داخل اللعبة. الأداة تختبر 231 توزيعًا ممكنًا بخطوات 5%، لكنها ترتب فقط التوزيعات التي سجلت لها نتائج فعلية؛ لا تحاكي معركة غير موثقة.":"Choose a stage and split, then log the actual in-game win/loss. The tool enumerates all 231 five-percent splits, but ranks only splits with observed results; it does not simulate undocumented battle mechanics."}</p></div>
      <div className="grid gap-3 sm:grid-cols-2"><Field label={ar?"البرج":"Trial"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={trialKey} onChange={e=>setTrialKey(e.target.value)}>{trialFloors.map(f=><option key={f.key} value={f.key}>{ar?f.ar:f.en}</option>)}</select></Field><Field label={ar?"المرحلة":"Stage"}><Input value={trialStage} onChange={e=>setTrialStage(e.target.value)} placeholder="1-1"/></Field><Field label={ar?"توزيع القوات":"Troop split"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={trialSplit} onChange={e=>setTrialSplit(e.target.value)}>{TRIAL_SPLITS.map(s=><option key={s.label} value={s.label}>{s.label}</option>)}</select></Field><Field label={ar?"عدد القوات (اختياري)":"Troop count (optional)"}><Input type="number" min="0" value={trialTroops} onChange={e=>setTrialTroops(e.target.value)}/></Field><Field label={ar?"نتيجة المحاولة":"Attempt result"}><select className="h-11 w-full rounded-xl border border-line bg-[#0b1422] px-3" value={trialOutcome} onChange={e=>setTrialOutcome(e.target.value)}><option value="win">{ar?"فوز":"Win"}</option><option value="loss">{ar?"خسارة":"Loss"}</option></select></Field></div>
      <div className="flex justify-end"><Button variant="primary" disabled={!q.isSuccess||draftAccountId!==activeAccount?.id||!isValidTrialStage(trialStage)||!isValidTrialTroopCount(trialTroops)||trialRunSave.isPending} onClick={()=>trialRunSave.mutate()}>{ar?"حفظ نتيجة المحاولة":"Save observed result"}</Button></div>
      <div><p className="mb-2 text-sm font-semibold">{ar?"أفضل التشكيلات حسب سجلاتك لهذه المرحلة":"Your best observed splits for this stage"}</p>{splitStats.length?<div className="space-y-2">{splitStats.slice(0,8).map(s=><div key={s.label} className="flex items-center justify-between rounded-lg bg-panel2 p-2 text-sm"><b>{s.label}</b><span>{s.wins}/{s.matches} · {Math.round(s.rate*100)}%</span></div>)}</div>:<p className="text-xs text-muted">{ar?"لم تسجل نتائج لهذه المرحلة بعد.":"No outcomes logged for this stage yet."}</p>}</div>
      <p className="text-[10px] text-muted">{ar?"تنبيه: نسبة الفوز هنا نسبة تجريبية من محاولاتك المسجلة وليست احتمال فوز إحصائي مضمون.":"Note: this is your observed win rate, not a guaranteed statistical win probability."}</p>
    </Card>
    <div><h3 className="mb-2 font-bold">{ar?"سجلات الاختبارات السابقة":"Previous trial records"}</h3>{saved.filter(r=>r.record_name!=="Mystic Trials Progress" && (r.data as any).tool!=="mystic_trial_empirical").length?<div className="space-y-2">{saved.filter(r=>r.record_name!=="Mystic Trials Progress" && (r.data as any).tool!=="mystic_trial_empirical").map(r=><Card key={r.id}><div className="flex justify-between"><b>{r.record_name}</b><span className="text-xs text-muted">{new Date(r.updated_at).toLocaleDateString()}</span></div><p className="mt-1 text-xs text-muted">{String((r.data as any).value ?? "")}</p></Card>)}</div>:<p className="text-xs text-muted">{ar?"سيظل أي سجل سابق محفوظًا كما هو.":"Existing tracker records remain preserved."}</p>}</div>
  </div>;
}
