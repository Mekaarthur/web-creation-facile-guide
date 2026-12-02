import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { User } from "lucide-react";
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

export default function Navbar() {
  const { t,i18n } = useTranslation();const en=i18n.language.startsWith("en");
  const [isCartOpen,setIsCartOpen] = useState(false);
  const { user,primaryRole } = useAuth();
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-background focus:px-4 focus:py-3 focus:text-foreground" onClick={event=>{const main=document.querySelector("main");if(main){event.preventDefault();main.setAttribute("tabindex","-1");main.focus();main.scrollIntoView({block:"start"});}}}>{en?"Skip to content":"Aller au contenu"}</a>
      <nav aria-label={en?"Main navigation":"Navigation principale"} className="fixed inset-x-0 top-0 z-50 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 lg:h-20 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={en?"Bikawô, home":"Bikawô, accueil"}>
            <img src="/images/bikawo-logo.png" alt="" className="h-10 w-auto lg:h-12" width={48} height={48} />
            <span className="hidden sm:inline text-xl font-bold tracking-tight text-foreground">Bikawô</span>
          </Link>
          <div className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex">
            {publicNavigation.map(({label,href}) => (
              <NavLink
                key={href}
                to={href}
                end={href.startsWith("/#")}
                {...(href === "/services" ? {"data-tutorial":"services"} : {})}
                className={({isActive})=>cn(
                  "rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-muted hover:text-primary",
                  isActive && !href.startsWith("/#") ? "bg-primary/10 text-primary" : "text-foreground"
                )}
              >
                {t(label)}
              </NavLink>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <GlobalSearch compact />
            <BikawoCartIndicator onOpenCart={()=>setIsCartOpen(true)} />
            <LanguageSwitcher />
            <div className="hidden items-center gap-2 xl:flex">
              {user && <NotificationBell />}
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
