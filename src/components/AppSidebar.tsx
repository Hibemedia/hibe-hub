import hibeLogoUrl from "@/assets/hibe-logo.png";
const hibeLogo = { url: hibeLogoUrl };
import { useState } from "react";
import { BarChart3, Calendar, Award, Archive, Settings, LogOut, Home, Users, Building2, LayoutGrid, Share2, Film, MoreHorizontal, Scissors, MessagesSquare, CalendarDays, ListTodo, PanelLeftClose, PanelLeftOpen, Clapperboard, FileText, Lock, Gift, Inbox, MessageCircle, type LucideIcon } from "lucide-react";
import { Link, NavLink, useLocation } from "@/lib/router-compat";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MEDIA_NAV, MediaNavItem, isMediaActive, mediaLeaves } from "@/lib/mediaNav";
import { useQuery } from "@tanstack/react-query";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { usePendingReviewCount } from "@/hooks/useReviews";
import { useClient } from "@/context/ClientContext";
import { useLogoUrls, ClientLogo } from "@/hooks/useLogoUrl";
import { useUnread } from "@/hooks/useChat";
import { useClientChatThreads } from "@/hooks/useClientChat";
import { useViewAs, ReadOnlyTip } from "@/context/ViewAs";
import { useBase } from "@/lib/paths";
import { User } from "lucide-react";
import { LOCKED_URLS } from "@/components/LockedFeature";
import { wrappedYear } from "@/lib/wrapped";

type Item = { title: string; url: string; icon: LucideIcon; prefix?: string | undefined; locked?: boolean | undefined };
export const CLIENT_MENU: Item[] = [
  { title: "Home", url: "/", icon: Home },
  { title: "Video's", url: "/videos", icon: Film, prefix: "/videos/" },
  { title: "Planning", url: "/planning", icon: Calendar },
  { title: "Resultaten", url: "/performance", icon: BarChart3 },
  { title: "Medailles", url: "/medals", icon: Award },
  { title: "Wrapped", url: "/wrapped", icon: Gift },
  { title: "Contentmomenten", url: "/content-moments", icon: Clapperboard },
  { title: "Scripts", url: "/scripts", icon: FileText },
  { title: "Branding & Archief", url: "/branding", icon: Archive },
];
const HIBE_MENU: Item[] = [
  { title: "Dashboard", url: "/hibe", icon: LayoutGrid },
  { title: "Media", url: "/hibe/videos", icon: Film, prefix: "/hibe/videos" },
  { title: "Socials-checklist", url: "/hibe/socials", icon: Share2 },
  { title: "Agenda", url: "/hibe/agenda", icon: CalendarDays },
  { title: "Taken", url: "/hibe/taken", icon: ListTodo },
  { title: "Contentmomenten", url: "/hibe/contentmomenten", icon: Clapperboard },
  { title: "Scripts", url: "/hibe/scripts", icon: FileText },
  { title: "Klanten", url: "/hibe/klanten", icon: Building2, prefix: "/hibe/klant" },
  { title: "Aanvragen", url: "/hibe/aanvragen", icon: Inbox },
  { title: "Chat", url: "/hibe/chat", icon: MessagesSquare },
  { title: "Klantchat", url: "/hibe/klantchat", icon: MessageCircle },
  { title: "Team", url: "/hibe/gebruikers", icon: Users },
];
const MEDIA_OPEN_KEY = "hibe.sidebar.media";
/** Counts per step for the Media Management submenu. */
export function useMediaCounts(enabled: boolean) {
  return useQuery({
    queryKey: ["video-items", "media-counts"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("video_items" as any).select("id,status,trashed_at");
      if (error) throw error;
      const c: Record<string, number> = {};
      const feedback: string[] = [], internal: string[] = [];
      for (const r of (data ?? []) as any[]) { const k = r.trashed_at ? "trash" : r.status; c[k] = (c[k] ?? 0) + 1; if (k === "feedback") feedback.push(r.id); if (k === "internal_review") internal.push(r.id); }
      // Feedback is split by round: a video that already has a CapCut final is CapCut feedback.
      // Interne controle is split the same way.
      const both = [...feedback, ...internal];
      const capcutIds = new Set<string>();
      if (both.length) {
        const { data: vers } = await supabase.from("video_versions" as any).select("item_id").in("item_id", both).eq("upload_status", "ready").eq("source", "capcut");
        for (const v of (vers ?? []) as any[]) capcutIds.add(v.item_id);
      }
      const capcut = feedback.filter((id) => capcutIds.has(id)).length, internalCapcut = internal.filter((id) => capcutIds.has(id)).length;
      c["feedback_capcut"] = capcut; c["feedback_edit"] = feedback.length - capcut;
      c["internal_capcut"] = internalCapcut; c["internal_edit"] = internal.length - internalCapcut;
      return c;
    },
  });
}

function MediaGroup({ item, collapsed }: { item: Item; collapsed: boolean }) {
  const { pathname: path, search } = useLocation();
  const { data: counts = {} } = useMediaCounts(true);
  const active = path.startsWith("/hibe/videos") || path.startsWith("/hibe/pipeline") || path.startsWith("/hibe/edits");
  const [open, setOpen] = useState(() => localStorage.getItem(MEDIA_OPEN_KEY) !== "0");
  const toggle = () => setOpen((o) => { localStorage.setItem(MEDIA_OPEN_KEY, o ? "0" : "1"); return !o; });
  const n = (s: MediaNavItem) => (s.count ? counts[s.count] : undefined);
  if (collapsed) return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild onPointerEnter={(e) => (e.currentTarget as HTMLElement).click()}>
        <button aria-label={item.title} className={cn("relative flex h-11 items-center justify-center rounded-md px-3", active ? "bg-lime/25 text-lime-strong" : "hover:bg-muted")}><item.icon className="h-5 w-5" strokeWidth={1.8} /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start" className="w-60">
        {mediaLeaves().map((s) => <DropdownMenuItem key={s.url} asChild><Link to={s.url} className="flex justify-between">{s.title}<span className="tabular text-muted-foreground">{n(s) || ""}</span></Link></DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const leaf = (s: MediaNavItem) => {
    const on = isMediaActive(s, path, search);
    return (
      <Link key={s.url} to={s.url} aria-current={on ? "page" : undefined} className={cn("flex h-8 items-center gap-2 rounded-md px-2 text-[13px]", on ? "bg-lime/25 font-semibold text-foreground" : "text-foreground hover:bg-muted")}>
        <span className="min-w-0 flex-1 truncate">{s.title}</span>{!!n(s) && <span className="text-[11px] tabular opacity-70">{n(s)}</span>}
      </Link>
    );
  };
  return (
    <div>
      <div className="flex h-11 items-center rounded-md text-sm font-medium">
        <NavLink to={item.url} end className={cn("flex h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-3 transition-colors", active ? "bg-lime/25 font-semibold" : "hover:bg-muted")}>
          <item.icon className={cn("h-5 w-5 shrink-0", active && "text-lime-strong")} strokeWidth={1.8} /><span className="truncate">{item.title}</span>
        </NavLink>
        <button onClick={toggle} aria-label={open ? "Stappen inklappen" : "Stappen uitklappen"} aria-expanded={open} className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-hidden"><ChevronDown className={cn("h-4 w-4 transition-transform", !open && "-rotate-90")} /></button>
      </div>
      {open && (
        <div className="mt-0.5 flex flex-col gap-0.5 pl-9">{MEDIA_NAV.map(leaf)}</div>
      )}
    </div>
  );
}

const COLLAPSE_KEY = "hibe.sidebar.collapsed";

/** HIBE: videos waiting for an internal check. */
function useHibeWaitingCount(enabled: boolean) {
  return useQuery({
    queryKey: ["video-items", "hibe-waiting-count"],
    enabled,
    queryFn: async () => {
      const { count, error } = await supabase.from("video_items" as any).select("id", { count: "exact", head: true }).eq("status", "internal_review");
      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** HIBE: open tasks assigned to the signed-in user. */
function useOpenTaskCount(enabled: boolean) {
  return useQuery({
    queryKey: ["tasks", "open-count"],
    enabled,
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return 0;
      const { count, error } = await supabase.from("tasks" as any).select("id", { count: "exact", head: true }).is("done_at", null).eq("assignee_id", user.id);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

function useActive(item: Item) {
  const path = useLocation().pathname;
  return path === item.url || (!!item.prefix && path.startsWith(item.prefix) && !path.startsWith("/hibe/klantchat"));
}

function Badge({ n }: { n?: number | undefined }) {
  if (!n) return null;
  return <span className="ml-auto min-w-5 rounded-full bg-lime px-1.5 text-center text-[11px] font-bold leading-5 text-lime-foreground tabular" aria-label={`${n} wachtend`}>{n}</span>;
}

function SideLink({ item, collapsed, badge }: { item: Item; collapsed: boolean; badge?: number | undefined }) {
  const active = useActive(item);
  const link = (
    <NavLink to={item.url} end data-tour={item.url} aria-label={collapsed ? item.title : undefined}
      className={cn("relative flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
        active ? "bg-lime/25 font-semibold text-foreground" : "text-foreground hover:bg-muted")}>
      <item.icon className={cn("h-5 w-5 shrink-0", active && "text-lime-strong", item.locked && !active && "text-muted-foreground")} strokeWidth={1.8} />
      {!collapsed && <span className={cn("truncate", item.locked && "text-muted-foreground")}>{item.title}</span>}
      {item.locked ? <Lock className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground", collapsed ? "absolute right-1.5 top-1.5 h-3 w-3" : "ml-auto")} aria-label="Niet in je pakket" /> : !collapsed ? <Badge n={badge} /> : !!badge && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-lime" aria-label={`${badge} wachtend`} />}
    </NavLink>
  );
  if (!collapsed) return link;
  return <Tooltip><TooltipTrigger asChild>{link}</TooltipTrigger><TooltipContent side="right">{item.title}{badge ? ` (${badge})` : ""}</TooltipContent></Tooltip>;
}

const logout = () => supabase.auth.signOut();

function LogoutLink({ collapsed }: { collapsed: boolean }) {
  const btn = (
    <button onClick={logout} aria-label={collapsed ? "Uitloggen" : undefined} className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted">
      <LogOut className="h-5 w-5 shrink-0" strokeWidth={1.8} />{!collapsed && "Uitloggen"}
    </button>
  );
  if (!collapsed) return btn;
  return <Tooltip><TooltipTrigger asChild>{btn}</TooltipTrigger><TooltipContent side="right">Uitloggen</TooltipContent></Tooltip>;
}

function Brand({ variant, collapsed }: { variant: "client" | "hibe"; collapsed: boolean }) {
  const { client } = useClient();
  const logos = useLogoUrls([variant === "client" ? client?.logo_url : null]);
  if (variant === "client" && client) {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <ClientLogo url={client.logo_url ? logos[client.logo_url] : null} name={client.name} size={32} />
        {!collapsed && <div className="min-w-0"><p className="truncate text-sm font-semibold leading-tight">{client.name}</p><p className="text-xs text-muted-foreground">HIBE Klantportaal</p></div>}
      </div>
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {collapsed
        ? <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-foreground"><img src={hibeLogo.url} alt="HIBE" className="w-6 dark:invert" /></span>
        : <><img src={hibeLogo.url} alt="HIBE" className="h-6 w-auto invert dark:invert-0" /><span className="text-base font-medium text-muted-foreground">Hub</span></>}
    </div>
  );
}

export function AppSidebar({ variant }: { variant: "client" | "hibe" }) {
  const { data: clientPending = 0 } = usePendingReviewCount();
  const { data: hibeWaiting = 0 } = useHibeWaitingCount(variant === "hibe");
  const { data: openTasks = 0 } = useOpenTaskCount(variant === "hibe");
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const [more, setMore] = useState(false);
  const toggle = () => setCollapsed((c) => { localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1"); return !c; });
  const viewAs = useViewAs();
  const base = useBase();
  const { client } = useClient();
  // Video-only clients keep every tab; the ones outside their package move to the end with a lock.
  // Wrapped is seasonal (December and January); HIBE previews it all year via the client tabs.
  const seasonal = wrappedYear(new Date()) !== null;
  const MENU = CLIENT_MENU.filter((i) => i.url !== "/wrapped" || seasonal);
  const clientMenu = client?.video_only ? [...MENU.filter((i) => !LOCKED_URLS.includes(i.url)), ...MENU.filter((i) => LOCKED_URLS.includes(i.url)).map((i) => ({ ...i, locked: true }))] : MENU;
  const items = variant === "hibe" ? HIBE_MENU : clientMenu.map((i) => ({ ...i, url: i.url === "/" ? base || "/" : base + i.url, prefix: i.prefix ? base + i.prefix : undefined }));
  const settings: Item = variant === "hibe" ? { title: "Instellingen", url: "/hibe/instellingen", icon: Settings } : { title: "Mijn account", url: "/settings", icon: User };
  const { data: chatUnread = {} } = useUnread(variant === "hibe");
  const chatCount = Object.values(chatUnread).reduce((a, b) => a + b, 0);
  const { data: clientThreads = [] } = useClientChatThreads(variant === "hibe");
  const clientChatCount = clientThreads.reduce((a, t) => a + t.unread, 0);
  const badgeFor = (i: Item) => i.icon === MessageCircle ? clientChatCount : i.icon === MessagesSquare ? chatCount : (i.icon === ListTodo ? openTasks : (i.icon === Film ? (variant === "hibe" ? hibeWaiting : clientPending) : undefined));
  const primary = items.slice(0, 5);
  const rest = [...items.slice(5), settings];
  const accountLink = viewAs
    ? <ReadOnlyTip className="block"><span className={cn("flex h-11 cursor-not-allowed items-center gap-3 rounded-md px-3 text-sm font-medium opacity-50")}><User className="h-5 w-5" strokeWidth={1.8} />{!collapsed && "Mijn account"}</span></ReadOnlyTip>
    : <SideLink item={settings} collapsed={collapsed} />;

  return (
    <>
      <aside className={cn("sticky hidden shrink-0", viewAs ? "top-11 h-[calc(100vh-2.75rem)]" : "top-0 h-screen", " flex-col border-r border-border bg-popover transition-[width] duration-200 md:flex", collapsed ? "w-16" : "w-[220px]")}>
        <div className={cn("flex h-14 items-center border-b border-border", collapsed ? "justify-center px-2" : "justify-between gap-2 pl-5 pr-3")}>
          {!collapsed && <Brand variant={variant} collapsed={false} />}
          <Tooltip>
            <TooltipTrigger asChild>
              <button onClick={toggle} aria-label={collapsed ? "Menu uitklappen" : "Menu inklappen"} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-hidden">
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{collapsed ? "Uitklappen" : "Inklappen"}</TooltipContent>
          </Tooltip>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-2" aria-label="Hoofdmenu">
          {items.map((i) => variant === "hibe" && i.icon === Film ? <MediaGroup key={i.url} item={i} collapsed={collapsed} /> : <SideLink key={i.url} item={i} collapsed={collapsed} badge={badgeFor(i)} />)}
        </nav>
        <div className="flex flex-col gap-1 border-t border-border p-2">
          {accountLink}
          {!viewAs && <LogoutLink collapsed={collapsed} />}
        </div>
      </aside>

      <nav aria-label="Hoofdmenu" data-bottom-nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-popover pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid grid-cols-6">
          {primary.map((i) => <BottomLink key={i.url} item={i} badge={badgeFor(i)} />)}
          <button onClick={() => setMore(true)} data-tour="more" className="flex h-16 min-w-0 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted-foreground">
            <MoreHorizontal className="h-5 w-5" /><span className="max-w-full truncate">Meer</span>
          </button>
        </div>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="rounded-t-lg">
          <SheetHeader><SheetTitle className="text-left text-base">Meer</SheetTitle></SheetHeader>
          <div className="mt-3 flex flex-col gap-1" onClick={() => setMore(false)}>
            {variant === "client"
              ? <>{items.slice(5).map((i) => <SideLink key={i.url} item={i} collapsed={false} badge={badgeFor(i)} />)}{accountLink}</>
              : rest.map((i) => <SideLink key={i.url} item={i} collapsed={false} badge={badgeFor(i)} />)}
            {!viewAs && <LogoutLink collapsed={false} />}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function BottomLink({ item, badge }: { item: Item; badge?: number | undefined }) {
  const active = useActive(item);
  const short = item.title.replace("-checklist", "").replace(" & Archief", "").replace("Contentmomenten", "Momenten");
  return (
    <NavLink to={item.url} end data-tour={item.url} className={cn("relative flex h-16 min-w-0 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium", active ? "text-foreground" : "text-muted-foreground")}>
      <span className={cn("flex h-7 w-11 items-center justify-center rounded-md", active && "bg-lime/25 text-lime-strong")}><item.icon className="h-5 w-5" strokeWidth={1.8} /></span>
      <span className="max-w-full truncate">{short}</span>
      {item.locked && <Lock className="absolute right-[calc(50%-22px)] top-2 h-3 w-3 text-muted-foreground" aria-label="Niet in je pakket" />}
      {!!badge && <span className="absolute right-[calc(50%-24px)] top-2 min-w-4 rounded-full bg-lime px-1 text-center text-[10px] font-bold leading-4 text-lime-foreground tabular">{badge}</span>}
    </NavLink>
  );
}
