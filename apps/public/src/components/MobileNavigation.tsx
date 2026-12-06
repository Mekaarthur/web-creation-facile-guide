import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Briefcase, CalendarDays, Home, Menu, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { SecureLogout } from "@/components/SecureLogout";
import LanguageSwitcher from "./LanguageSwitcher";
import { publicNavigation } from "@/utils/publicNavigation";
import { secondaryNavigation } from "@/utils/secondaryNavigation";
import { cn } from "@/lib/utils";

const mainIcons = [Briefcase,Home,CalendarDays,User];

export function MobileNavigation() {
  const [open,setOpen] = useState(false);
  const { t,i18n } = useTranslation();const en=(i18n.resolvedLanguage||i18n.language||"fr").startsWith("en");
  const language=en?"en":"fr";
  const { user,primaryRole } = useAuth();
  const close = () => setOpen(false);
  const accountPath = user ? primaryRole === "provider" ? "/espace-prestataire" : "/espace-personnel" : "/auth";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className={cn("h-10 w-10 rounded-xl",user?"2xl:hidden":"xl:hidden")} aria-label={en?"Open menu":"Ouvrir le menu"}>
          <Menu className="h-6 w-6" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full max-w-sm flex-col gap-0 p-0">
        <SheetTitle className="sr-only">{en?"Bikawô navigation":"Navigation Bikawô"}</SheetTitle>
        <SheetDescription className="sr-only">{en?"Packages, services, help and account":"Packages, services, aide et espace personnel"}</SheetDescription>
        <div className="border-b border-border px-5 py-5">
          <Link to="/" onClick={close} className="inline-flex items-center gap-3">
            <img src="/images/bikawo-logo.png" alt="" className="h-10 w-auto" />
            <span className="text-xl font-bold">Bikawô</span>
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <div className="space-y-2">
            {publicNavigation.map(({href,label},index)=>{
              const Icon=mainIcons[index];
              return <NavLink key={href} to={href} onClick={close} end={href.startsWith("/#")}
                className={({isActive})=>cn("group flex min-h-12 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors hover:bg-muted",
                  isActive && !href.startsWith("/#") ? "bg-primary/10 text-primary" : "text-foreground")}>
                <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <span className="flex-1">{t(label)}</span><ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </NavLink>;
            })}
          </div>
          {secondaryNavigation.map(group=><section key={group.id} className="mt-5 border-t border-border pt-4">
            <h2 className="px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group[language]}</h2>
            <div className="mt-2 space-y-1">{group.links.filter(l=>l.href!=="/nous-recrutons").map(l=><Link key={l.href} to={l.href} onClick={close} className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">{l[language]}<ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true"/></Link>)}</div>
          </section>)}
        </div>
        <div className="space-y-3 border-t border-border p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">{en?"Language":"Langue"}</span><LanguageSwitcher />
          </div>
          <Button asChild className="min-h-11 w-full rounded-xl">
            <Link to={accountPath} onClick={close}><User className="mr-2 h-4 w-4" aria-hidden="true" />{user?t("nav.myAccount"):t("auth.login")}</Link>
          </Button>
          {user && <SecureLogout variant="outline" size="sm" className="w-full" />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
