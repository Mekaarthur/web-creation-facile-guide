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
} from "lucide-react";
import { NotificationBell } from './NotificationBell';
import { SecureLogout } from '@/components/SecureLogout';
import { cn } from "@/lib/utils";

const navigationGroups = [
  {
    label: "Vue d'ensemble",
    items: [
      { title: "Tableau de bord",    href: "/modern-admin",            icon: BarChart3, scBlocked: true, moBlocked: true },
      { title: "Analytics",    href: "/modern-admin/analytics",  icon: PieChart,  scBlocked: true, moBlocked: true },
      { title: "Temps Réel",   href: "/modern-admin/realtime",   icon: Activity,  scBlocked: true, moBlocked: true },
    ]
  },
  {
    label: "Sécurité & Finance",
    items: [
      { title: "Sécurité",            href: "/modern-admin/security",         icon: Lock },
      { title: "Finance",             href: "/modern-admin/finance",           icon: Euro,             aoBlocked: true, scBlocked: true, moBlocked: true },
      { title: "Urgences",            href: "/modern-admin/urgences",          icon: AlertTriangle },
      { title: "Réclamations",        href: "/modern-admin/reclamations",      icon: MessageSquareWarning, cpBlocked: true },
      { title: "RGPD / Suppressions", href: "/modern-admin/rgpd-deletions",    icon: ShieldCheck,      aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    ]
  },
  {
    label: "Clients et prestataires",
    items: [
      { title: "Utilisateurs",  href: "/modern-admin/utilisateurs",  icon: UserCog,   countKey: null, cpBlocked: true, scBlocked: true },
      { title: "Clients",       href: "/modern-admin/clients",       icon: Users,     countKey: null, cpBlocked: true },
      { title: "Prestataires",  href: "/modern-admin/providers",     icon: UserCheck, countKey: "prestatairesPending" as const, scBlocked: true },
      { title: "Candidatures",  href: "/modern-admin/applications",  icon: FileText,  countKey: "candidatures" as const, cpBlocked: true, scBlocked: true },
      { title: "Binômes",       href: "/modern-admin/binomes",       icon: Star,      countKey: null },
      { title: "Cooptation",    href: "/modern-admin/cooptation",    icon: Gift,      countKey: null },
    ]
  },
  {
    label: "Automatisation",
    items: [
      { title: "Onboarding",   href: "/modern-admin/onboarding", icon: CheckSquare },
      { title: "Affectation des missions",  href: "/modern-admin/matching",   icon: Zap },
    ]
  },
  {
    label: "Opérations",
    items: [
      { title: "Missions",          href: "/modern-admin/missions",            icon: Target,       countKey: "missionsPending" as const },
      { title: "Réservations à l’unité",      href: "/modern-admin/reservations",        icon: Calendar,     countKey: null },
      { title: "Packages", href: "/modern-admin/programmes", icon: Calendar, adminOnly: true },
      { title: "Compétences et planning", href: "/modern-admin/package-prestataires", icon: UserCheck, adminOnly: true },
      { title: "Demandes",          href: "/modern-admin/demandes",            icon: MessageSquare, countKey: "demandesPersonnalisees" as const },
      { title: "Paiements",         href: "/modern-admin/payments",            icon: CreditCard,   countKey: null,               scBlocked: true, moBlocked: true },
      { title: "Factures",          href: "/modern-admin/invoices",            icon: FileText,     countKey: null,               scBlocked: true, moBlocked: true },

    ]
  },
  {
    label: "Communication",
    items: [
      { title: "Messages",       href: "/modern-admin/messages",       icon: MessageSquare, countKey: "messages" as const, cpBlocked: true, moBlocked: true },
      { title: "Notifications",  href: "/modern-admin/notifications",  icon: Bell,          countKey: null },
      { title: "Avis & Notes",   href: "/modern-admin/reviews",        icon: Star,          countKey: "moderation" as const },
    ]
  },
  {
    label: "Modération",
    items: [
      { title: "Alertes",       href: "/modern-admin/alerts",   icon: AlertTriangle, countKey: "alerts" as const, cpBlocked: true, scBlocked: true },
      { title: "Signalements",  href: "/modern-admin/reports",  icon: Flag,          countKey: null,              cpBlocked: true, scBlocked: true },
      { title: "Qualité",       href: "/modern-admin/quality",  icon: CheckSquare,   countKey: null,              cpBlocked: true, scBlocked: true },
    ]
  },
  {
    label: "Configuration",
    items: [
      { title: "Tarifs",       href: "/modern-admin/tarifs",         icon: Tag,        scBlocked: true },
      { title: "Zones",        href: "/modern-admin/zones",          icon: MapPin },
      { title: "Marque",       href: "/modern-admin/marque",         icon: Palette },
      { title: "Paramètres",   href: "/modern-admin/settings",       icon: Settings,   aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
      { title: "Rapports",     href: "/modern-admin/reports-data",   icon: TrendingUp, scBlocked: true, moBlocked: true },
    ]
  },
  {
    label: "Tests & Systèmes",
    items: [
      { title: "Anomalies",        href: "/modern-admin/anomalies",        icon: AlertTriangle },
      { title: "Monitoring",       href: "/modern-admin/monitoring",        icon: Activity },
      { title: "Tests Critiques",  href: "/modern-admin/tests-critiques",  icon: FlaskConical },
      { title: "Tests Emails",     href: "/modern-admin/tests-emails",     icon: Mail },
      { title: "Accès Admin",      href: "/modern-admin/acces",            icon: Clock,          aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    ]
  },
  {
    label: "Gouvernance",
    items: [
      { title: "Vue d'ensemble",          href: "/modern-admin/governance-overview",    icon: Eye,           aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
      { title: "Agents Opérationnels",   href: "/modern-admin/agents-operationnels",   icon: UserCog,      aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
      { title: "Comptables/Partenaires", href: "/modern-admin/comptables-partenaires", icon: Calculator,   aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
      { title: "Support Clients",        href: "/modern-admin/support-clients",        icon: Shield,       aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
      { title: "Modérateurs",            href: "/modern-admin/moderateurs",            icon: AlertTriangle, aoBlocked: true, cpBlocked: true, scBlocked: true, moBlocked: true },
    ]
  }
];

type CountKey = "prestatairesPending" | "candidatures" | "missionsPending" | "messages" | "moderation" | "alerts";

function AdminSidebar() {
  const location = useLocation();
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
      return location.pathname === '/modern-admin' || location.pathname === '/modern-admin/';
    }
    return location.pathname === href;
  };

  return (
    <Sidebar className="border-r border-border">
      <SidebarContent className="p-4">
        {/* Logo */}
        <div className="flex items-center gap-3 px-2 py-4 mb-2 border-b">
          <img
            src="/bikawo-logo.png"
            alt="Bikawô"
            className="h-9 w-9 object-contain flex-shrink-0"
          />
          {!collapsed && (
            <div>
              <h2 className="font-bold text-lg">Bikawô Admin</h2>
              <p className="text-xs text-muted-foreground">Interface d'administration</p>
            </div>
          )}
        </div>

        {/* Retour au site */}
        <Link
          to="/"
          className={cn(
            "flex items-center gap-2 px-3 py-2 mb-3 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors",
            collapsed && "justify-center"
          )}
        >
          <Home className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>← Retour au site</span>}
        </Link>

        {/* Navigation */}
        {navigationGroups.map((group, groupIndex) => {
          const visibleItems = group.items.filter(item => {
            if ((item as any).adminOnly && !hasRole("admin")) return false;
            if (isAOOnly && (item as any).aoBlocked) return false;
            if (isCPOnly && (item as any).cpBlocked) return false;
            if (isSCOnly && (item as any).scBlocked) return false;
            if (isMOOnly && (item as any).moBlocked) return false;
            return true;
          });
          if (visibleItems.length === 0) return null;
          return (
          <SidebarGroup key={groupIndex}>
            {!collapsed && (
              <SidebarGroupLabel className="text-xs font-semibold text-foreground uppercase tracking-wide mb-1">
                {group.label}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu className="space-y-0.5">
                {visibleItems.map((item) => {
                  const active = isActive(item.href);
                  const countKey = (item as any).countKey as CountKey | null;
                  const badgeCount = countKey && counts ? counts[countKey] : 0;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild>
                        <Link
                          to={item.href}
                          className={cn(
                            "flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-sm",
                            "hover:bg-accent hover:text-accent-foreground",
                            active && "bg-primary text-primary-foreground font-medium"
                          )}
                        >
                          <item.icon className="w-4 h-4 flex-shrink-0" />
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
            </SidebarGroupContent>
          </SidebarGroup>
          ); })}
      </SidebarContent>
    </Sidebar>
  );
}

export default function ModernAdminLayout() {
  const { hasRole } = useAuth();
  const isAOOnly = hasRole('agent_operationnel') && !hasRole('admin');
  const isSCOnly = hasRole('support_client') && !hasRole('admin');
  // R-AO-06: 8h pour AO, R-SC-06: 4h pour SC
  const inactivityMs = isAOOnly ? 8 * 60 * 60 * 1000 : isSCOnly ? 4 * 60 * 60 * 1000 : 0;
  useInactivityTimeout(isAOOnly || isSCOnly, inactivityMs);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AdminSidebar />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="h-auto min-h-[56px] sm:h-16 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40">
            <div className="flex items-center justify-between px-3 sm:px-6 py-2 sm:py-0 h-full gap-2">
              <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                <SidebarTrigger />
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-xl font-semibold truncate">Administration Bikawo</h1>
                  <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Gérez votre plateforme en temps réel</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
                <NotificationBell />

                <Link
                  to="/"
                  className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors text-sm"
                >
                  <Home className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="hidden sm:inline">Retour au site</span>
                </Link>

                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent">
                  <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center">
                    <Users className="w-3 h-3 text-primary-foreground" />
                  </div>
                  <span className="text-sm font-medium">Admin</span>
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
          <main className="flex-1 p-3 sm:p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
