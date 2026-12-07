import AdminConfigurationWorkspace from "./AdminConfigurationWorkspace";
import AdminGovernanceWorkspace from "./AdminGovernanceWorkspace";
import AdminRelationWorkspace from "./AdminRelationWorkspace";
import AdminFinanceWorkspace from "./AdminFinanceWorkspace";
import AdminOperationsWorkspace from "./AdminOperationsWorkspace";
import AdminPeopleWorkspace from "./AdminPeopleWorkspace";
import AdminDecisionCockpit from "./AdminDecisionCockpit";
import AdminWorkspaceNav from "./AdminWorkspaceNav";
import { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Badge } from "@/components/ui/badge";
import { useAdminCounts } from "@/hooks/useAdminCounts";
import { useAuth } from "@/hooks/useAuth";
import { useInactivityTimeout } from "@/hooks/admin/useInactivityTimeout";
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar
} from "@/components/ui/sidebar";
import {
  BarChart3,
  Users,
  UserCheck,
  Target,
  Euro,
  Activity,
  Settings,
  Palette,
  Bell,
  Shield,
  MessageSquare,
  Calendar,
  MapPin,
  AlertTriangle,
  CreditCard,
  FileText,
  PieChart,
  Gift,
  MessageSquareWarning,
  Landmark,
  Zap,
  Star,
  CheckSquare,
  Flag,
  FlaskConical,
  Lock,
  Mail,
  TrendingUp,
  UserCog,
  Clock,
  ShieldCheck,
  Home,
  Tag,
  Calculator,
  Eye,
  ChevronDown,
  Search,
} from "lucide-react";
import { NotificationBell } from './NotificationBell';
import { SecureLogout } from '@/components/SecureLogout';
import { cn } from "@/lib/utils";

const navigationGroups = [
  { label: "Pilotage", icon: BarChart3, items: [
    { title: "Tableau de bord",    href: "/modern-admin",            icon: BarChart3, scBlocked: true, moBlocked: true },
    { title: "Statistiques",    href: "/modern-admin/analytics",  icon: PieChart,  scBlocked: true, moBlocked: true },
    { title: "Activité en temps réel",   href: "/modern-admin/realtime",   icon: Activity,  scBlocked: true, moBlocked: true },
    { title: "Rapports",     href: "/modern-admin/reports-data",   icon: TrendingUp, scBlocked: true, moBlocked: true },
  ] },
  { label: "Opérations", icon: Calendar, items: [
    { title: "Réservations à l’unité",      href: "/modern-admin/reservations",        icon: Calendar,     countKey: null },
    { title: "Packages", href: "/modern-admin/programmes", icon: Calendar, adminOnly: true },
    { title: "Missions",          href: "/modern-admin/missions",            icon: Target,       countKey: "missionsPending" as const },
    { title: "Affectation des missions",  href: "/modern-admin/matching",   icon: Zap },
    { title: "Compétences et planning", href: "/modern-admin/package-prestataires", icon: UserCheck, adminOnly: true },
  ] },
  { label: "Clients et prestataires", icon: Users, items: [
    { title: "Clients",       href: "/modern-admin/clients",       icon: Users,     countKey: null, cpBlocked: true },
    { title: "Utilisateurs",  href: "/modern-admin/utilisateurs",  icon: UserCog,   countKey: null, cpBlocked: true, scBlocked: true },
    { title: "Prestataires",  href: "/modern-admin/providers",     icon: UserCheck, countKey: "prestatairesPending" as const, scBlocked: true },
    { title: "Candidatures",  href: "/modern-admin/applications",  icon: FileText,  countKey: "candidatures" as const, cpBlocked: true, scBlocked: true },
    { title: "Onboarding",   href: "/modern-admin/onboarding", icon: CheckSquare },
    { title: "Binômes",       href: "/modern-admin/binomes",       icon: Star,      countKey: null },
    { title: "Cooptation",    href: "/modern-admin/cooptation",    icon: Gift,      countKey: null },
  ] },
  { label: "Finance", icon: Euro, items: [
    { title: "Finance",             href: "/modern-admin/finance",           icon: Euro,             aoBlocked: true, scBlocked: true, moBlocked: true },
    { title: "Paiements",         href: "/modern-admin/payments",            aoBlocked: true, icon: CreditCard,   countKey: null,               scBlocked: true, moBlocked: true },
    { title: "Factures",          href: "/modern-admin/invoices",            aoBlocked: true, icon: FileText,     countKey: null,               scBlocked: true, moBlocked: true },
  ] },
  { label: "Relation client et qualité", icon: MessageSquare, items: [
    { title: "Demandes",          href: "/modern-admin/demandes",            icon: MessageSquare, countKey: "demandesPersonnalisees" as const },
    { title: "Messages",       href: "/modern-admin/messages",       icon: MessageSquare, countKey: "messages" as const, cpBlocked: true, moBlocked: true },
    { title: "Notifications",  href: "/modern-admin/notifications",  icon: Bell,          countKey: null },
    { title: "Réclamations",        href: "/modern-admin/reclamations",      icon: MessageSquareWarning, cpBlocked: true },
    { title: "Urgences",            href: "/modern-admin/urgences",          icon: AlertTriangle },
    { title: "Avis & Notes",   href: "/modern-admin/reviews",        icon: Star,          countKey: "moderation" as const },
    { title: "Signalements",  href: "/modern-admin/reports",  icon: Flag,          countKey: null,              cpBlocked: true, scBlocked: true },
    { title: "Qualité",       href: "/modern-admin/quality",  icon: CheckSquare,   countKey: null,              cpBlocked: true, scBlocked: true },
  ] },
  { label: "Conformité et gouvernance", icon: ShieldCheck, items: [
    { title: "RGPD / Suppressions", href: "/modern-admin/rgpd-deletions",    icon: ShieldCheck,      aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    { title: "Sécurité",            href: "/modern-admin/security",         icon: Lock },
    { title: "Accès Admin",      href: "/modern-admin/acces",            icon: Clock,          aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    { title: "Gouvernance",          href: "/modern-admin/governance-overview",    icon: Eye,           aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    { title: "Agents Opérationnels",   href: "/modern-admin/agents-operationnels",   icon: UserCog,      aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    { title: "Comptables/Partenaires", href: "/modern-admin/comptables-partenaires", icon: Calculator,   aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    { title: "Support Clients",        href: "/modern-admin/support-clients",        icon: Shield,       aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    { title: "Modérateurs",            href: "/modern-admin/moderateurs",            icon: AlertTriangle, aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
  ] },
  { label: "Configuration", icon: Settings, items: [
    { title: "Tarifs",       href: "/modern-admin/tarifs",         aoBlocked: true, icon: Tag,        scBlocked: true },
    { title: "Zones",        href: "/modern-admin/zones",          icon: MapPin },
    { title: "Marque",       href: "/modern-admin/marque",         icon: Palette },
    { title: "Paramètres",   href: "/modern-admin/settings",       icon: Settings,   aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
  ] },
  { label: "Supervision technique", icon: Activity, items: [
    { title: "Alertes",       href: "/modern-admin/alerts",   icon: AlertTriangle, countKey: "alerts" as const, cpBlocked: true, scBlocked: true },
    { title: "Anomalies",        href: "/modern-admin/anomalies",        icon: AlertTriangle },
    { title: "Monitoring",       href: "/modern-admin/monitoring",        icon: Activity },
    { title: "Tests Critiques",  href: "/modern-admin/tests-critiques",  icon: FlaskConical },
    { title: "Tests Emails",     href: "/modern-admin/tests-emails",     icon: Mail },
  ] },
];

type CountKey = "prestatairesPending" | "candidatures" | "missionsPending" | "messages" | "moderation" | "alerts" | "demandesPersonnalisees";

function AdminSidebar() {
  const location = useLocation();
  const [search,setSearch]=useState("");
  const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const query=normalize(search.trim());
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const { isMobile, setOpenMobile } = useSidebar();
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const { data: counts } = useAdminCounts();
  const { hasRole } = useAuth();
  const isAOOnly = hasRole('agent_operationnel') && !hasRole('admin');
  const isCPOnly = hasRole('comptable_partenaire') && !hasRole('admin');
  const isSCOnly = hasRole('support_client') && !hasRole('admin');
  const isMOOnly = hasRole('moderator') && !hasRole('admin');

  const isActive = (href: string) => {
    if (href === '/modern-admin') {
      return location.pathname === '/modern-admin' || location.pathname === '/modern-admin/' || location.pathname === '/modern-admin/dashboard';
    }
    const aliases: Record<string,string> = {dashboard:"",prestataires:"providers",candidatures:"applications",paiements:"payments",factures:"invoices",alertes:"alerts",rapports:"reports",parametres:"settings",securite:"security",pricing:"tarifs"};
    const path=location.pathname.replace(/\/$/,"");
    const slug=path.split("/").pop()??"";
    const canonical=Object.prototype.hasOwnProperty.call(aliases,slug)?"/modern-admin"+(aliases[slug]?"/"+aliases[slug]:""):path;
    return canonical === href;
  };

  const permittedGroups=navigationGroups.map(group=>({...group,items:group.items.filter(item=>{
    if ((item as any).adminOnly && !hasRole("admin")) return false;
    if (isAOOnly && (item as any).aoBlocked) return false;
    if (isCPOnly && (item as any).cpBlocked) return false;
    if (isSCOnly && (item as any).scBlocked) return false;
    if (isMOOnly && (item as any).moBlocked) return false;
    return true;
  }).filter(item=>!query||collapsed||normalize(group.label+" "+item.title).includes(query))})).filter(group=>group.items.length);

  return (
    <Sidebar className="border-r border-border">
      <SidebarContent className="bg-[#17365C] p-3 text-white">
        {/* Logo */}
        <div className="flex items-center gap-3 px-2 py-4 mb-2 border-b border-white/20">
          <img
            src="/bikawo-logo.png"
            alt="Bikawô"
            className="h-9 w-9 rounded-lg bg-white object-contain flex-shrink-0"
          />
          {!collapsed && (
            <div>
              <h2 className="font-bold text-lg">Bikawô · Admin</h2>
              <p className="text-xs text-white/70">Pilotage et opérations</p>
            </div>
          )}
        </div>

        {/* Retour au site */}
        <a
          href="https://bikawo.com/"
          className={cn(
            "flex items-center gap-2 px-3 py-2 mb-3 rounded-lg text-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors",
            collapsed && "justify-center"
          )}
        >
          <Home className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Retour au site public</span>}
        </a>

        {!collapsed&&<div className="mb-3">
          <label htmlFor="admin-nav-search" className="sr-only">Rechercher une rubrique autorisée</label>
          <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-white/70" aria-hidden="true"/><input id="admin-nav-search" type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Rechercher une rubrique" className="min-h-11 w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"/></div>
        </div>}
        {query&&!collapsed&&permittedGroups.length===0&&<p role="status" className="px-3 py-3 text-sm text-white/80">Aucune rubrique correspondante.</p>}
        {/* Navigation */}
        {permittedGroups.map((group) => {
          const visibleItems=group.items;
          const activeGroup=visibleItems.some(item=>isActive(item.href));
          const groupKey=location.pathname+":"+group.label;
          const open=Boolean(query&&!collapsed)||(expanded[groupKey]??activeGroup);
          const pending=visibleItems.some(item=>{const key=(item as {countKey?:CountKey}).countKey;return !!key&&!!counts&&counts[key]>0;});
          return (
          <SidebarGroup key={group.label} className="p-0">
            {!collapsed && <button type="button" aria-expanded={open} disabled={Boolean(query)} onClick={()=>setExpanded(prev=>({...prev,[groupKey]:!open}))}
              className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-3 text-sm font-semibold text-left text-white hover:bg-white/10",activeGroup&&"bg-white/15")}>
              <group.icon className="h-4 w-4 shrink-0"/><span className="flex-1">{group.label}</span>{pending&&!open&&<span className="h-2 w-2 rounded-full bg-destructive" aria-label="Actions à traiter"/>}<ChevronDown className={cn("h-4 w-4 transition-transform",open&&"rotate-180")}/>
            </button>}
            {(open||collapsed)&&<SidebarGroupContent>
              <SidebarMenu className="space-y-0.5">
                {visibleItems.map((item) => {
                  const active = isActive(item.href);
                  const countKey = (item as any).countKey as CountKey | null;
                  const badgeCount = countKey && counts ? counts[countKey] : 0;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild tooltip={item.title} className="text-white hover:bg-white/10 hover:text-white active:bg-white/15 active:text-white">
                        <Link
                          to={item.href}
                          aria-current={active?"page":undefined}
                          aria-label={item.title}
                          onClick={()=>{if(isMobile)setOpenMobile(false)}}
                          className={cn(
                            "flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-sm",
                            "text-white/90 hover:bg-white/10 hover:text-white",
                            active && "bg-primary text-primary-foreground font-medium"
                          )}
                        >
                          <item.icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                          {!collapsed && (
                            <>
                              <span className="flex-1">{item.title}</span>
                              {badgeCount > 0 && (
                                <Badge
                                  variant="destructive"
                                  className="text-[10px] px-1.5 py-0 min-w-[18px] text-center"
                                >
                                  {badgeCount}
                                </Badge>
                              )}
                            </>
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>}
          </SidebarGroup>
          ); })}
      </SidebarContent>
    </Sidebar>
  );
}

export default function ModernAdminLayout() {
  const { hasRole } = useAuth();
  const location=useLocation();
  const showCockpit=hasRole("admin")&&["/modern-admin","/modern-admin/dashboard"].includes(location.pathname.replace(/\/$/,""));
  const isAOOnly = hasRole('agent_operationnel') && !hasRole('admin');
  const isSCOnly = hasRole('support_client') && !hasRole('admin');
  // R-AO-06: 8h pour AO, R-SC-06: 4h pour SC
  const inactivityMs = isAOOnly ? 8 * 60 * 60 * 1000 : isSCOnly ? 4 * 60 * 60 * 1000 : 0;
  useInactivityTimeout(isAOOnly || isSCOnly, inactivityMs);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-[#FAF7F2] dark:bg-background">
        <AdminSidebar />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="h-auto min-h-[56px] sm:h-16 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40">
            <div className="flex items-center justify-between px-3 sm:px-6 py-2 sm:py-0 h-full gap-2">
              <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                <SidebarTrigger />
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-xl font-semibold truncate">Bikawô · Administration</h1>
                  <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Pilotage et opérations</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
                <NotificationBell />

                <a
                  href="https://bikawo.com/"
                  className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors text-sm"
                >
                  <Home className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="hidden sm:inline">Retour au site</span>
                </a>

                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent">
                  <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center">
                    <Users className="w-3 h-3 text-primary-foreground" />
                  </div>
                  <span className="text-sm font-medium">{hasRole("admin")?"Admin":"Équipe Bikawô"}</span>
                </div>

                <SecureLogout
                  variant="outline"
                  size="sm"
                  showIcon={true}
                />
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main data-clarity-mask="true" className="flex-1 min-w-0 p-3 sm:p-6 overflow-auto">
            <AdminWorkspaceNav />
            {showCockpit&&<AdminDecisionCockpit/>}
            {hasRole("admin")&&<AdminPeopleWorkspace/>}
            {hasRole("admin")&&<AdminOperationsWorkspace/>}
            {hasRole("admin")&&<AdminFinanceWorkspace/>}
            {hasRole("admin")&&<AdminRelationWorkspace/>}
            {hasRole("admin")&&<AdminGovernanceWorkspace/>}
            {hasRole("admin")&&<AdminConfigurationWorkspace/>}
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
