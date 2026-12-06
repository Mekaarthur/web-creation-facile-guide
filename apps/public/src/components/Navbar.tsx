import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronDown, User } from "lucide-react";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { MobileNavigation } from "@/components/MobileNavigation";
import LanguageSwitcher from "./LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import BikawoCart from "@/components/BikawoCart";
import BikawoCartIndicator from "@/components/BikawoCartIndicator";
import { SecureLogout } from "@/components/SecureLogout";
import { GlobalSearch } from "@/components/search/GlobalSearch";

import { publicNavigation } from "@/utils/publicNavigation";
import { secondaryNavigation } from "@/utils/secondaryNavigation";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export default function Navbar() {
  const { t,i18n } = useTranslation();const en=(i18n.resolvedLanguage||i18n.language||"fr").startsWith("en");
  const language=en?"en":"fr";
  const [isCartOpen,setIsCartOpen] = useState(false);
  const { user,primaryRole } = useAuth();
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-background focus:px-4 focus:py-3 focus:text-foreground" onClick={event=>{const main=document.querySelector("main");if(main){event.preventDefault();main.setAttribute("tabindex","-1");main.focus();main.scrollIntoView({block:"start"});}}}>{en?"Skip to content":"Aller au contenu"}</a>
      <nav aria-label={en?"Main navigation":"Navigation principale"} className="fixed inset-x-0 top-0 z-50 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 lg:h-20 lg:px-8 2xl:max-w-[90rem]">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={en?"Bikawô, home":"Bikawô, accueil"}>
            <img src="/images/bikawo-logo.png" alt="" className="h-10 w-auto lg:h-12" width={48} height={48} />
            <span className="hidden sm:inline text-xl font-bold tracking-tight text-foreground">Bikawô</span>
          </Link>
          <div className={cn("hidden min-w-0 flex-1 items-center justify-center gap-0",user?"2xl:flex":"xl:flex")}>
            {publicNavigation.map(({label,href}) => (
              <NavLink
                key={href}
                to={href}
                end={href.startsWith("/#")}
                {...(href === "/services" ? {"data-tutorial":"services"} : {})}
                className={({isActive})=>cn(
                  "rounded-lg px-2 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-muted hover:text-primary",
                  isActive && !href.startsWith("/#") ? "bg-primary/10 text-primary" : "text-foreground"
                )}
              >
                {t(label)}
              </NavLink>
            ))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-10 gap-1 px-2 text-sm font-semibold whitespace-nowrap">{en?"Help & info":"Aide et infos"}<ChevronDown className="h-4 w-4" aria-hidden="true"/></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 max-h-[70vh] overflow-y-auto">
                {secondaryNavigation.map((group,index)=><DropdownMenuGroup key={group.id}>
                  {index>0&&<DropdownMenuSeparator/>}
                  <DropdownMenuLabel className="text-xs text-muted-foreground">{group[language]}</DropdownMenuLabel>
                  {group.links.filter(l=>l.href!=="/nous-recrutons").map(l=><DropdownMenuItem key={l.href} asChild><Link to={l.href} className="min-h-10 cursor-pointer">{l[language]}</Link></DropdownMenuItem>)}
                </DropdownMenuGroup>)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <GlobalSearch compact />
            <BikawoCartIndicator onOpenCart={()=>setIsCartOpen(true)} />
            <LanguageSwitcher />
            {user && <div className="hidden xl:block"><NotificationBell /></div>}
            <div className={cn("hidden items-center gap-2",user?"2xl:flex":"xl:flex")}>
              <Button asChild size="sm" variant="outline" className="h-10 rounded-xl border-primary/30 text-primary">
                <Link to={user ? primaryRole === "provider" ? "/espace-prestataire" : "/espace-personnel" : "/auth"}>
                  <User className="mr-2 h-4 w-4" aria-hidden="true" />{user ? t("nav.myAccount") : t("auth.login")}
                </Link>
              </Button>
              {user && <SecureLogout size="sm" variant="outline" />}
            </div>
            <MobileNavigation />
          </div>
        </div>
      </nav>
      <BikawoCart isOpen={isCartOpen} onClose={()=>setIsCartOpen(false)} />
    </>
  );
}
