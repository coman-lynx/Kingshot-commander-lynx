import { useEffect, useMemo, useState } from "react";
import { createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { AppShell } from "./components/AppShell";
import { AppContext, useAppContext } from "./lib/app-context";
import { browserLanguage, translations, type Language, type TranslationKey } from "./lib/i18n";
import { supabase } from "./lib/supabase";
import type { PlayerAccount } from "./lib/types";
import AuthPage from "./pages/AuthPage";
import OnboardingPage from "./pages/OnboardingPage";
import DashboardPage from "./pages/DashboardPage";
import AccountsPage from "./pages/AccountsPage";
import { HeroesManagerPage, HeroGearPlannerPage, PetsManagerPage, TroopTrainingCalculatorPage, GovernorCharmCalculatorPage, GovernorGearCalculatorPage, BuildingsUpgradeCalculatorPage, KingdomTimelinePage, SimpleTrackerPage } from "./pages/GameModules";
import { ChangeLogPage, SettingsPage, SnapshotsPage, SyncPage } from "./pages/SystemPages";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { ResearchPlannerPage } from "./pages/ResearchPlannerPage";
import { PetAdvancementPlannerPage } from "./pages/PetAdvancementPlannerPage";
import { HeroShardPlannerPage } from "./pages/HeroShardPlannerPage";
import { FormationBuilderPage, MysticTrialsPlannerPage } from "./pages/CombatToolsPage";
import { UpgradeEventPlannerPage } from "./pages/UpgradeEventPlannerPage";

const rootRoute = createRootRoute({ component: AppShell });
const routeTree = rootRoute.addChildren([
 createRoute({getParentRoute:()=>rootRoute,path:"/",component:HomeRoute}),
 createRoute({getParentRoute:()=>rootRoute,path:"/accounts",component:AccountsPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/heroes",component:HeroesManagerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/hero-gear",component:HeroGearPlannerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/hero-shards",component:HeroShardPlannerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/governor-gear",component:GovernorGearCalculatorPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/charms",component:GovernorCharmCalculatorPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/pets",component:PetsManagerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/pet-planner",component:PetAdvancementPlannerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/buildings",component:()=> <BuildingsUpgradeCalculatorPage modeOnly="normal"/>}),
 createRoute({getParentRoute:()=>rootRoute,path:"/truegold",component:()=> <BuildingsUpgradeCalculatorPage modeOnly="truegold"/>}),
 createRoute({getParentRoute:()=>rootRoute,path:"/research",component:ResearchPlannerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/training-calculator",component:TroopTrainingCalculatorPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/resources",component:()=> <SimpleTrackerPage category="resources" titleKey="resources"/>}),

 createRoute({getParentRoute:()=>rootRoute,path:"/formations",component:FormationBuilderPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/mystery-trials",component:MysticTrialsPlannerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/upgrade-planner",component:UpgradeEventPlannerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/snapshots",component:SnapshotsPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/change-log",component:ChangeLogPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/sync",component:SyncPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/timeline",component:KingdomTimelinePage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/settings",component:SettingsRoute}),
 createRoute({getParentRoute:()=>rootRoute,path:"/reset-password",component:ResetPasswordPage}),
]);
const router=createRouter({routeTree,basepath:import.meta.env.BASE_URL==="."||import.meta.env.BASE_URL==="./"?"/":import.meta.env.BASE_URL.slice(0,-1)});
declare module "@tanstack/react-router" { interface Register { router: typeof router } }

export default function App() {
 const [session,setSession]=useState<Session|null>(null);
 const [authReady,setAuthReady]=useState(false);
 const [language,setLanguageState]=useState<Language>(()=>{const stored=localStorage.getItem("kcl_language");return stored==="ar"||stored==="en"?stored:browserLanguage();});
 const [activeId,setActiveId]=useState(localStorage.getItem("kcl_active_account")||"");
 useEffect(()=>{
  let alive=true;
  supabase.auth.getSession().then(({data})=>{if(alive){setSession(data.session);setAuthReady(true);}}).catch(()=>{if(alive){setSession(null);setAuthReady(true);}});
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
 useEffect(()=>{const saved=session?.user.user_metadata?.language;if(saved==="ar"||saved==="en"){setLanguageState(saved);localStorage.setItem("kcl_language",saved);}},[session?.user.id]);
 const value=useMemo(()=>({user:user?{id:user.id,email:user.email}:null,accounts,activeAccount,setActiveAccountId,language,setLanguage,t:(key:TranslationKey)=>translations[language][key]}),[user,accounts,activeAccount,activeId,language]);
 if(!authReady)return <div className="grid min-h-screen place-items-center text-sm text-muted">{translations[language].loadingWorkspace}</div>;
 if(!user)return <AppContext.Provider value={value}><AuthPage/></AppContext.Provider>;
 if(accountsQuery.isLoading)return <div className="grid min-h-screen place-items-center text-sm text-muted">{translations[language].loadingAccounts}</div>;
 if(accountsQuery.error)return <div className="grid min-h-screen place-items-center p-6 text-sm text-red-300">{accountsQuery.error.message}</div>;
 return <AppContext.Provider value={value}><RouterProvider router={router}/></AppContext.Provider>;
}
function HomeRoute(){const {accounts}=useAppContext();return accounts.length===0?<OnboardingPage/>:<DashboardPage/>;}
function SettingsRoute(){ const {setLanguage}=useAppContext(); return <SettingsPage onLanguageChange={setLanguage}/>; }
