import { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { AppShell } from "./components/AppShell";
import { AppContext } from "./lib/app-context";
import { browserLanguage, translations, type Language, type TranslationKey } from "./lib/i18n";
import { supabase } from "./lib/supabase";
import type { PlayerAccount } from "./lib/types";
import AuthPage from "./pages/AuthPage";
import OnboardingPage from "./pages/OnboardingPage";
import DashboardPage from "./pages/DashboardPage";
import AccountsPage from "./pages/AccountsPage";
import HeroesPage from "./pages/HeroesPage";
import { ChangeLogPage, PlaceholderPage, SettingsPage, SnapshotsPage, SyncPage } from "./pages/SystemPages";

export default function App() {
 const [session,setSession]=useState<Session|null>(null);
 const [authReady,setAuthReady]=useState(false);
 const [language,setLanguageState]=useState<Language>(()=>(localStorage.getItem("kcl_language") as Language)||browserLanguage());
 const [activeId,setActiveId]=useState(localStorage.getItem("kcl_active_account")||"");
 useEffect(()=>{
  let alive=true;
  supabase.auth.getSession().then(({data})=>{if(alive){setSession(data.session);setAuthReady(true);}});
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setAuthReady(true);});
  return ()=>{alive=false;subscription.unsubscribe();};
 },[]);
 const user=session?.user??null;
 const accountsQuery=useQuery({
  queryKey:["accounts",user?.id],enabled:!!user,
  queryFn:async()=>{const {data,error}=await supabase.from("player_accounts").select("*").order("created_at",{ascending:true});if(error)throw error;return (data??[]) as PlayerAccount[];},
 });
 const accounts=accountsQuery.data??[];
 useEffect(()=>{
  if(!accounts.length){setActiveId("");localStorage.removeItem("kcl_active_account");return;}
  if(!accounts.some(a=>a.id===activeId)){
   const next=accounts.find(a=>a.metadata?.primary)??accounts[0];
   setActiveId(next.id);localStorage.setItem("kcl_active_account",next.id);
  }
 },[accounts,activeId]);
 const activeAccount=accounts.find(a=>a.id===activeId)??accounts[0]??null;
 const setActiveAccountId=(id:string)=>{setActiveId(id);localStorage.setItem("kcl_active_account",id);};
 const setLanguage=(l:Language)=>{setLanguageState(l);localStorage.setItem("kcl_language",l);};
 useEffect(()=>{document.documentElement.lang=language;document.documentElement.dir=language==="ar"?"rtl":"ltr";},[language]);
 const value=useMemo(()=>({user:user?{id:user.id,email:user.email}:null,accounts,activeAccount,setActiveAccountId,language,setLanguage,t:(key:TranslationKey)=>translations[language][key]}),[user,accounts,activeAccount,activeId,language]);
 if(!authReady)return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading secure workspace…</div>;
 if(!user)return <AppContext.Provider value={value}><Routes><Route path="*" element={<AuthPage/>}/></Routes></AppContext.Provider>;
 if(accountsQuery.isLoading)return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading your accounts…</div>;
 if(accountsQuery.error)return <div className="grid min-h-screen place-items-center p-6 text-sm text-red-300">{accountsQuery.error.message}</div>;
 if(accounts.length===0)return <AppContext.Provider value={value}><OnboardingPage/></AppContext.Provider>;
 return <AppContext.Provider value={value}>
  <Routes>
   <Route element={<AppShell/>}>
    <Route index element={<DashboardPage/>}/>
    <Route path="/accounts" element={<AccountsPage/>}/>
    <Route path="/heroes" element={<HeroesPage/>}/>
    <Route path="/hero-gear" element={<PlaceholderPage title={translations[language].heroGear}/>}/>
    <Route path="/governor-gear" element={<PlaceholderPage title={translations[language].governorGear}/>}/>
    <Route path="/charms" element={<PlaceholderPage title={translations[language].charms}/>}/>
    <Route path="/pets" element={<PlaceholderPage title={translations[language].pets}/>}/>
    <Route path="/buildings" element={<PlaceholderPage title={translations[language].buildings}/>}/>
    <Route path="/research" element={<PlaceholderPage title={translations[language].research}/>}/>
    <Route path="/troops" element={<PlaceholderPage title={translations[language].troops}/>}/>
    <Route path="/resources" element={<PlaceholderPage title={translations[language].resources}/>}/>
    <Route path="/formations" element={<PlaceholderPage title={translations[language].formations}/>}/>
    <Route path="/mystery-trials" element={<PlaceholderPage title={translations[language].trials}/>}/>
    <Route path="/upgrade-planner" element={<PlaceholderPage title={translations[language].planner}/>}/>
    <Route path="/snapshots" element={<SnapshotsPage/>}/>
    <Route path="/change-log" element={<ChangeLogPage/>}/>
    <Route path="/sync" element={<SyncPage/>}/>
    <Route path="/settings" element={<SettingsPage onLanguageChange={setLanguage}/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
   </Route>
  </Routes>
 </AppContext.Provider>;
}