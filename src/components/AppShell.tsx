import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { useAppContext } from "../lib/app-context";
import { supabase } from "../lib/supabase";
import { signOutUser } from "../lib/auth-flow.js";
import { toast } from "sonner";
import { Badge, Button } from "./ui";
import {
  LayoutDashboard, Users, Swords, Shield, Gem, Coins, PawPrint, Building2, FlaskConical,
  Package, Trophy, Camera, History, RefreshCw, Link2, Sparkles, Medal, Dumbbell, UsersRound, ListChecks,
  Settings, LogOut, Languages, ChevronDown, Menu, X, CalendarDays, GraduationCap
} from "lucide-react";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

const nav = [
  { to: "/", key: "dashboard", icon: LayoutDashboard },
  { to: "/accounts", key: "accounts", icon: Users },
  { to: "/heroes", key: "heroes", icon: Swords },
  { to: "/hero-library", key: "heroLibrary", icon: UsersRound },
  { to: "/masters", key: "masters", icon: GraduationCap },
  { to: "/hero-gear", key: "heroGear", icon: Shield },
  { to: "/hero-shards", key: "heroShards", icon: Sparkles },
  { to: "/governor-gear", key: "governorGear", icon: Medal },
  { to: "/charms", key: "charms", icon: Gem },
  { to: "/pets", key: "pets", icon: PawPrint },
  { to: "/timeline", key: "timeline", icon: CalendarDays },
  { to: "/training-calculator", key: "troopCalculator", icon: Dumbbell },
  { to: "/buildings", key: "buildings", icon: Building2 },
  { to: "/truegold", key: "truegold", icon: Coins },
  { to: "/research", key: "research", icon: FlaskConical },
  { to: "/resources", key: "resources", icon: Package },
  { to: "/formations", key: "formations", icon: UsersRound },
  { to: "/mystery-trials", key: "trials", icon: Trophy },
  { to: "/upgrade-planner", key: "planner", icon: ListChecks },
  { to: "/snapshots", key: "snapshots", icon: Camera },
  { to: "/change-log", key: "changeLog", icon: History },
  { to: "/sync", key: "sync", icon: RefreshCw },
  { to: "/kingshotcommand", key: "kingshotCommand", icon: Link2 },
  { to: "/settings", key: "settings", icon: Settings },
] as const;

const autoSyncInFlight = new Set<string>();
const autoSyncLastAttempt = new Map<string, number>();

export function AppShell() {
  const { t, language, setLanguage, accounts, activeAccount, setActiveAccountId, user } = useAppContext();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [mobileMenu, setMobileMenu] = useState(false);

  // Sync every linked account in the signed-in user's workspace, not only the selected one.
  // Each account remains isolated by owner_id inside the Edge Function.
  useEffect(() => {
    if (!user?.id || accounts.length === 0) return;
    let disposed = false;
    const syncedAccountIds = new Set<string>();

    const syncAccountIfDue = async (account: typeof accounts[number]) => {
      const accountId = account.id;
      if (!account.external_player_id || disposed || document.visibilityState !== "visible" || autoSyncInFlight.has(accountId)) return;
      const lastAttempt = autoSyncLastAttempt.get(accountId) ?? 0;
      if (Date.now() - lastAttempt < 10 * 60 * 1000) return;
      autoSyncLastAttempt.set(accountId, Date.now());
      autoSyncInFlight.add(accountId);
      try {
        const { data: runs, error: runsError } = await supabase
          .from("account_sync_runs")
          .select("started_at")
          .eq("account_id", accountId)
          .order("started_at", { ascending: false })
          .limit(1);
        if (runsError) throw runsError;
        const lastSyncAt = runs?.[0]?.started_at ? Date.parse(runs[0].started_at) : 0;
        if (lastSyncAt && Date.now() - lastSyncAt < 2 * 60 * 60 * 1000) return;

        const { data, error } = await supabase.functions.invoke("sync-game-account", {
          body: { account_id: accountId },
        });
        if (error) throw error;
        if (!data?.ok) throw new Error(data?.message ?? data?.error ?? "Automatic game sync failed.");
        syncedAccountIds.add(accountId);
      } catch (error) {
        console.warn("Automatic game sync failed for account:", accountId, error instanceof Error ? error.message : error);
      } finally {
        autoSyncInFlight.delete(accountId);
      }
    };

    const syncKingshotCommandIfDue = async (account: typeof accounts[number]) => {
      if (disposed || document.visibilityState !== "visible") return;
      const key = "kingshotcommand:" + account.id;
      if (autoSyncInFlight.has(key)) return;
      const lastAttempt = autoSyncLastAttempt.get(key) ?? 0;
      if (Date.now() - lastAttempt < 10 * 60 * 1000) return;
      autoSyncLastAttempt.set(key, Date.now());
      autoSyncInFlight.add(key);
      try {
        const { data: connection, error: connectionError } = await supabase
          .from("external_oauth_connections")
          .select("last_synced_at")
          .eq("account_id", account.id)
          .eq("provider", "kingshotcommand")
          .maybeSingle();
        if (connectionError) throw connectionError;
        if (!connection) return;
        const lastSyncAt = connection.last_synced_at ? Date.parse(connection.last_synced_at) : 0;
        if (lastSyncAt && Date.now() - lastSyncAt < 2 * 60 * 60 * 1000) return;
        const { data, error } = await supabase.functions.invoke("kingshotcommand-oauth", {
          body: { action: "sync", account_id: account.id },
        });
        if (error) throw error;
        if (!data?.ok) throw new Error(data?.error ?? "KingshotCommand inventory sync failed.");
        syncedAccountIds.add(account.id);
      } catch (error) {
        console.warn("Automatic KingshotCommand sync failed for account:", account.id, error instanceof Error ? error.message : error);
      } finally {
        autoSyncInFlight.delete(key);
      }
    };

    const syncAllLinkedAccounts = async () => {
      for (const account of accounts) {
        if (disposed || document.visibilityState !== "visible") break;
        await syncAccountIfDue(account);
        await syncKingshotCommandIfDue(account);
      }
      if (!disposed && syncedAccountIds.size > 0) {
        const syncedIds = [...syncedAccountIds];
        syncedAccountIds.clear();
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["accounts", user.id] }),
          ...syncedIds.map(accountId => queryClient.invalidateQueries({ predicate: query => query.queryKey.includes(accountId) })),
        ]);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void syncAllLinkedAccounts();
    };
    void syncAllLinkedAccounts();
    const interval = window.setInterval(() => void syncAllLinkedAccounts(), 10 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [accounts, user?.id, queryClient]);
  const titleKey = nav.find(n => n.to === location.pathname)?.key ?? "dashboard";
  const switchLang = () => {
    const next = language === "en" ? "ar" : "en";
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    setLanguage(next);
  };
  const signOut = async () => {
    try {
      await signOutUser(supabase.auth);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("error"));
    }
  };
  const links = nav.map(({ to, key, icon: Icon }) => (
    <Link key={to} to={to} activeOptions={{exact:to==="/"}}
      activeProps={{className:"nav-link nav-link-active"}}
      inactiveProps={{className:"nav-link"}}
      onClick={() => setMobileMenu(false)}>
      <Icon size={17} strokeWidth={1.8}/><span>{t(key)}</span>
    </Link>
  ));
  return <div className="min-h-screen">
    <aside className="sidebar hidden lg:flex">
      <Brand/>
      <div className="px-3 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[.2em] text-muted">{t("workspace")}</div>
      <nav className="flex-1 space-y-1 overflow-y-auto">{links}</nav>
      <div className="mt-4 border-t border-line px-3 pt-4">
        <div className="truncate text-xs text-muted">{user?.email}</div>
        <Button variant="ghost" className="mt-2 w-full justify-start" onClick={signOut}><LogOut size={16}/>{t("signOut")}</Button>
      </div>
    </aside>
    {mobileMenu && <div className="fixed inset-0 z-50 bg-black/70 lg:hidden" onClick={() => setMobileMenu(false)}>
      <aside className="flex h-full w-[min(86vw,330px)] flex-col border-e border-line bg-[#0b1220] p-3" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between"><Brand/><Button size="icon" variant="ghost" onClick={() => setMobileMenu(false)}><X/></Button></div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">{links}</nav>
        <Button variant="ghost" onClick={signOut}><LogOut size={16}/>{t("signOut")}</Button>
      </aside>
    </div>}
    <main className="lg:ps-[268px]">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-bg/90 px-4 py-3 backdrop-blur-xl sm:px-7">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button size="icon" variant="ghost" className="lg:hidden" onClick={() => setMobileMenu(true)} aria-label="Open navigation"><Menu/></Button>
            <div className="min-w-0"><div className="text-[10px] font-bold uppercase tracking-[.2em] text-gold">KINGSHOT LYNX COMMAND CENTER</div><h1 className="truncate text-lg font-bold sm:text-xl">{t(titleKey)}</h1></div>
          </div>
          <div className="flex items-center gap-2">
            {accounts.length > 0 && <div className="relative hidden sm:block">
              <select value={activeAccount?.id ?? ""} onChange={e => setActiveAccountId(e.target.value)} className="h-10 max-w-[190px] appearance-none rounded-xl border border-line bg-panel px-3 pe-8 text-xs text-ink">
                {accounts.map(a => <option key={a.id} value={a.id}>{a.account_name}{a.metadata?.primary ? " ★" : ""}</option>)}
              </select><ChevronDown className="pointer-events-none absolute end-2 top-3 text-muted" size={14}/>
            </div>}
            <Button size="icon" variant="secondary" onClick={switchLang} aria-label="Switch language"><Languages size={17}/></Button>
            <div className="hidden md:block"><Badge>{language === "ar" ? "العربية" : "ENGLISH"}</Badge></div>
          </div>
        </div>
      </header>
      {accounts.length > 0 && <div className="border-b border-line/70 px-4 py-2 sm:hidden">
        <select value={activeAccount?.id ?? ""} onChange={e => setActiveAccountId(e.target.value)} className="h-10 w-full rounded-xl border border-line bg-panel px-3 text-sm">
          {accounts.map(a => <option key={a.id} value={a.id}>{a.account_name}{a.metadata?.primary ? " ★" : ""}</option>)}
        </select>
      </div>}
      <div className="mx-auto max-w-[1500px] px-4 pb-28 pt-6 sm:px-7 lg:pb-10"><Outlet/></div>
    </main>
    <nav className="mobile-tabs lg:hidden">
      {nav.filter(n => ["/", "/accounts", "/heroes", "/hero-library", "/pets", "/settings"].includes(n.to)).map(({to,key,icon:Icon}) =>
        <Link key={to} to={to} activeOptions={{exact:to==="/"}}
          activeProps={{className:"mobile-tab mobile-tab-active"}}
          inactiveProps={{className:"mobile-tab"}}>
          <Icon size={18}/><span>{t(key)}</span>
        </Link>)}
    </nav>
  </div>;
}

function Brand() {
  return <div className="flex items-center gap-3 px-2 py-2">
    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#f0d38a] to-[#8b672a] text-xl font-black text-[#15110a] shadow-lg">♧</div>
    <div><div className="text-[12px] font-black tracking-[.12em] text-ink">KINGSHOT LYNX</div><div className="text-[10px] tracking-[.16em] text-gold">COMMAND CENTER</div></div>
  </div>;
}