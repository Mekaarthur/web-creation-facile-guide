import type {ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export function useAccountCopy(){
 const {i18n}=useTranslation();
 const en=(i18n.resolvedLanguage||i18n.language||"fr").startsWith("en");
 return (fr:string,english:string)=>en?english:fr;
}
export default function AccountPageShell({children,wide=false}:{children:ReactNode;wide?:boolean}){
 const copy=useAccountCopy();
 return <div className="min-h-screen bg-[#fbf8f3] dark:bg-background">
  <header className="border-b border-border bg-background">
   <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
    <Link to="/" aria-label={copy("Bikawô, accueil","Bikawô, home")} className="inline-flex shrink-0 items-center gap-2"><img src="/images/bikawo-logo.png" alt="" className="h-10 w-10 object-contain" width={40} height={40}/><span className="font-bold text-foreground sm:text-xl">Bikawô</span></Link>
    <div className="flex items-center gap-3"><Link to="/aide" className="text-sm font-semibold text-primary hover:underline">{copy("Aide","Help")}</Link><LanguageSwitcher/></div>
   </div>
  </header>
  <main data-clarity-mask="true" className={"mx-auto px-4 py-8 sm:px-6 sm:py-12 lg:px-8 "+(wide?"max-w-6xl":"max-w-lg")}>
   {children}
   <div className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
    <Link to="/" className="hover:text-primary hover:underline">{copy("Retour à l’accueil","Back to home")}</Link>
    <Link to="/contact" className="hover:text-primary hover:underline">{copy("Contacter l’équipe","Contact the team")}</Link>
    <Link to="/politique-confidentialite" className="hover:text-primary hover:underline">{copy("Confidentialité","Privacy policy")}</Link>
    <button type="button" onClick={()=>window.dispatchEvent(new CustomEvent("openCookieSettings"))} className="hover:text-primary hover:underline">{copy("Gérer mes cookies","Manage cookies")}</button>
   </div>
  </main>
 </div>;
}
export const accountCardClass="rounded-2xl border border-border bg-card shadow-sm";
export const accountButtonClass="min-h-12 w-full rounded-xl";
export const accountFieldClass="min-h-12 rounded-xl bg-background text-base";
