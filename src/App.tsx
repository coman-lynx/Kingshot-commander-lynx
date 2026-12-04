import { Component, useEffect, useMemo, useState, type ErrorInfo, type ReactNode } from "react";
import { createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { AppShell } from "./components/AppShell";
import { AppContext, useAppContext } from "./lib/app-context";
import { browserLanguage, translations, type Language, type TranslationKey } from "./lib/i18n";
import { supabase } from "./lib/supabase";
import { initializeAuthSession } from "./lib/auth-flow.js";
import type { PlayerAccount } from "./lib/types";
import AuthPage from "./pages/AuthPage";
import OnboardingPage from "./pages/OnboardingPage";
import DashboardPage from "./pages/DashboardPage";
import AccountsPage from "./pages/AccountsPage";
import { HeroesManagerPage, HeroGearPlannerPage, PetsManagerPage, TroopTrainingCalculatorPage, GovernorCharmCalculatorPage, GovernorGearCalculatorPage, BuildingsUpgradeCalculatorPage, KingdomTimelinePage, SimpleTrackerPage } from "./pages/GameModules";
import { ChangeLogPage, SettingsPage, SnapshotsPage, SyncPage } from "./pages/SystemPages";
import { KingshotCommandPage, KingshotCommandCallbackPage } from "./pages/KingshotCommandPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { ResearchPlannerPage } from "./pages/ResearchPlannerPage";
import { PetAdvancementPlannerPage } from "./pages/PetAdvancementPlannerPage";
import { HeroShardPlannerPage } from "./pages/HeroShardPlannerPage";
import { FormationBuilderPage, MysticTrialsPlannerPage } from "./pages/CombatToolsPage";
import { UpgradeEventPlannerPage } from "./pages/UpgradeEventPlannerPage";
import { MastersPage } from "./pages/MastersPage";
import { HeroLibraryPage } from "./pages/HeroLibraryPage";

const rootRoute = createRootRoute({ component: AppShell });
const routeTree = rootRoute.addChildren([
 createRoute({getParentRoute:()=>rootRoute,path:"/",component:HomeRoute}),
 createRoute({getParentRoute:()=>rootRoute,path:"/accounts",component:AccountsPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/heroes",component:HeroesManagerPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/hero-library",component:HeroLibraryPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/masters",component:MastersPage}),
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
 createRoute({getParentRoute:()=>rootRoute,path:"/kingshotcommand",component:KingshotCommandPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/oauth/kingshotcommand/callback",component:KingshotCommandCallbackPage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/timeline",component:KingdomTimelinePage}),
 createRoute({getParentRoute:()=>rootRoute,path:"/settings",component:SettingsRoute}),
 createRoute({getParentRoute:()=>rootRoute,path:"/reset-password",component:ResetPasswordPage}),
]);
const router=createRouter({routeTree,basepath:import.meta.env.BASE_URL==="."||import.meta.env.BASE_URL==="./"?"/":import.meta.env.BASE_URL.slice(0,-1)});
declare module "@tanstack/react-router" { interface Register { router: typeof router } }

export default function App() {
 const queryClient=useQueryClient();
 const [syncStatus,setSyncStatus]=useState<"connecting"|"connected"|"disconnected">("connecting");
 const [session,setSession]=useState<Session|null>(null);
 const [authReady,setAuthReady]=useState(false);
 const [language,setLanguageState]=useState<Language>(()=>{const stored=localStorage.getItem("kcl_language");return stored==="ar"||stored==="en"?stored:browserLanguage();});
 const [activeId,setActiveId]=useState(localStorage.getItem("kcl_active_account")||"");
 useEffect(()=>initializeAuthSession(supabase.auth,{
  onSession:setSession,
  onReady:()=>setAuthReady(true),
 }),[]);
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
 const accountIds=accounts.map(account=>account.id).sort().join(",");
 const setActiveAccountId=(id:string)=>{setActiveId(id);localStorage.setItem("kcl_active_account",id);};
 useEffect(()=>{
  if(!user||!accountIds){setSyncStatus("disconnected");return;}
  let alive=true;
  setSyncStatus("connecting");
  let channel=supabase.channel("workspace-sync:"+user.id+":"+accountIds);
  channel=channel.on("postgres_changes",{event:"*",schema:"public",table:"player_accounts",filter:"owner_id=eq."+user.id},()=>{
   void queryClient.invalidateQueries({queryKey:["accounts",user.id]});
  });
  for(const accountId of accountIds.split(",")){
   const refreshAccount=()=>{void queryClient.invalidateQueries({predicate:query=>query.queryKey.includes(accountId)});};
   channel=channel
    .on("postgres_changes",{event:"*",schema:"public",table:"account_records",filter:"account_id=eq."+accountId},refreshAccount)
    .on("postgres_changes",{event:"*",schema:"public",table:"account_change_log",filter:"account_id=eq."+accountId},refreshAccount)
    .on("postgres_changes",{event:"*",schema:"public",table:"account_snapshots",filter:"account_id=eq."+accountId},refreshAccount)
    .on("postgres_changes",{event:"*",schema:"public",table:"account_sync_runs",filter:"account_id=eq."+accountId},refreshAccount);
  }
  channel=channel.subscribe(status=>{
   if(!alive)return;
   if(status==="SUBSCRIBED")setSyncStatus("connected");
   else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED")setSyncStatus("disconnected");
   else setSyncStatus("connecting");
  });
  return ()=>{alive=false;void supabase.removeChannel(channel);};
 },[user?.id,accountIds,queryClient]);
 const setLanguage=(l:Language)=>{setLanguageState(l);localStorage.setItem("kcl_language",l);};
 useEffect(()=>{document.documentElement.lang=language;document.documentElement.dir=language==="ar"?"rtl":"ltr";},[language]);
 useEffect(()=>{const saved=session?.user.user_metadata?.language;if(saved==="ar"||saved==="en"){setLanguageState(saved);localStorage.setItem("kcl_language",saved);}},[session?.user.id]);
 const value=useMemo(()=>({user:user?{id:user.id,email:user.email}:null,accounts,activeAccount,setActiveAccountId,language,setLanguage,t:(key:TranslationKey)=>translations[language][key],syncStatus}),[user,accounts,activeAccount,activeId,language,syncStatus]);
 if(!authReady)return <div className="grid min-h-screen place-items-center text-sm text-muted">{translations[language].loadingWorkspace}</div>;
 const isPasswordRecoveryRoute=window.location.pathname.replace(/\/+$/,"").endsWith("/reset-password");
 if(!user&&!isPasswordRecoveryRoute)return <AppContext.Provider value={value}><AppErrorBoundary language={language}><AuthPage/></AppErrorBoundary></AppContext.Provider>;
 if(user&&accountsQuery.isLoading)return <div className="grid min-h-screen place-items-center text-sm text-muted">{translations[language].loadingAccounts}</div>;
 if(accountsQuery.error)return <div className="grid min-h-screen place-items-center gap-3 p-6 text-sm text-red-300"><p>{accountsQuery.error.message}</p><button className="rounded-xl border border-line bg-panel px-4 py-2 text-sm text-foreground" onClick={()=>accountsQuery.refetch()}>{language==="ar"?"إعادة المحاولة":"Retry"}</button></div>;
 return <AppContext.Provider value={value}><AppErrorBoundary language={language}><RouterProvider router={router}/></AppErrorBoundary></AppContext.Provider>;
}
type ErrorBoundaryProps={children:ReactNode;language:Language};
type ErrorBoundaryState={hasError:boolean;message:string};
class AppErrorBoundary extends Component<ErrorBoundaryProps,ErrorBoundaryState>{
 state:ErrorBoundaryState={hasError:false,message:""};
 static getDerivedStateFromError(error:unknown):ErrorBoundaryState{return {hasError:true,message:error instanceof Error?error.message:"Unexpected application error"};}
 componentDidCatch(error:Error,info:ErrorInfo){console.error("Kingshot Command Center render error",error,info.componentStack);}
 render(){if(this.state.hasError)return <div className="grid min-h-screen place-items-center p-6"><div className="max-w-lg rounded-2xl border border-line bg-panel p-6 text-center"><h2 className="text-lg font-bold">{this.props.language==="ar"?"حدث خطأ غير متوقع":"Something went wrong"}</h2><p className="mt-2 text-sm text-muted">{this.props.language==="ar"?"الصفحة واجهت خطأ. أعد تحميل التطبيق للمتابعة.":"The page encountered an error. Reload the app to continue."}</p><p className="mt-2 break-words text-xs text-red-300">{this.state.message}</p><button className="mt-4 rounded-xl bg-gold px-4 py-2 font-semibold text-slate-950" onClick={()=>window.location.reload()}>{this.props.language==="ar"?"إعادة تحميل التطبيق":"Reload app"}</button></div></div>;return this.props.children;}
}
function HomeRoute(){const {accounts}=useAppContext();return accounts.length===0?<OnboardingPage/>:<DashboardPage/>;}
function SettingsRoute(){ const {setLanguage}=useAppContext(); return <SettingsPage onLanguageChange={setLanguage}/>; }
