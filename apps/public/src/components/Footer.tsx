import { Mail, Phone, MapPin, Facebook, Twitter, Linkedin, Instagram, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import traceurSap from "@/assets/traceur-sap.jpg";
import { secondaryNavigation, type SecondaryGroup } from "@/utils/secondaryNavigation";

const socialLinks=[
 {icon:Facebook,href:"https://facebook.com/bikawo",name:"Facebook"},
 {icon:Instagram,href:"https://www.instagram.com/bikawo_officiel",name:"Instagram"},
 {icon:Linkedin,href:"https://linkedin.com/company/bikawo",name:"LinkedIn"},
 {icon:Twitter,href:"https://twitter.com/bikawo",name:"Twitter"}
];
const serviceLinks=[
 {href:"/bika-kids",name:"Bika Kids"},{href:"/bika-maison",name:"Bika Maison"},
 {href:"/bika-seniors",name:"Bika Seniors"},{href:"/bika-animals",name:"Bika Animals"},
 {href:"/bika-vie",name:"Bika Vie"},{href:"/bika-travel",name:"Bika Travel"},{href:"/bika-plus",name:"Bika Plus"}
];
const solutions:SecondaryGroup={id:"solutions",fr:"Nos solutions",en:"Our services",links:[
 {href:"/packages",fr:"Les huit packages",en:"Eight packages"},
 {href:"/services",fr:"Services à l’unité",en:"One-off services"},
 {href:"/#comment-ca-marche",fr:"Comment ça marche",en:"How it works"},
 {href:"/espace-personnel",fr:"Mon espace personnel",en:"My account"}
]};
const legalLinks=[
 {href:"/mentions-legales",fr:"Mentions légales",en:"Legal notice"},
 {href:"/cgu",fr:"CGV et CGU",en:"Terms and conditions"},
 {href:"/information-consommateurs",fr:"Information consommateurs",en:"Consumer information"},
 {href:"/politique-confidentialite",fr:"Confidentialité",en:"Privacy policy"},
 {href:"/politique-cookies",fr:"Politique de cookies",en:"Cookie policy"}
];
const focus="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
export default function Footer(){
 const {i18n}=useTranslation();
 const language=(i18n.resolvedLanguage||i18n.language||"fr").startsWith("en")?"en":"fr";
 const copy=(fr:string,en:string)=>language==="en"?en:fr;
 const groups=[solutions,...secondaryNavigation];
 const textLink="inline-flex min-h-9 items-center rounded-sm text-sm leading-relaxed text-white/85 hover:text-white hover:underline underline-offset-4 "+focus;
 return <footer className="bg-[#17365C] text-white">
  <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
   <div className="grid gap-6 border-b border-white/20 pb-8 lg:grid-cols-[1.1fr_1fr] lg:items-end">
    <div>
     <Link to="/" className={"inline-flex items-center gap-3 rounded-lg "+focus} aria-label={copy("Bikawô, accueil","Bikawô, home")}><img src="/images/bikawo-logo.png" alt="" className="h-12 w-12 rounded-lg bg-white object-contain p-1" width={48} height={48}/><span className="text-2xl font-bold">Bikawô</span></Link>
     <p className="mt-4 text-2xl font-bold leading-tight tracking-tight">{copy("Votre quotidien, un peu plus léger.","Your everyday life, a little lighter.")}</p>
     <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">{copy("Des packages personnalisables et des services à l’unité en Île-de-France.","Customisable packages and one-off services in Île-de-France.")}</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
     <a href="tel:+33609085390" className={"flex min-w-0 items-center gap-3 rounded-xl border border-white/20 p-4 hover:bg-white/10 "+focus}><Phone className="h-5 w-5 shrink-0" aria-hidden="true"/><div><p className="text-xs text-white/80">{copy("Téléphone","Phone")}</p><p className="font-semibold">06 09 08 53 90</p></div></a>
     <a href="mailto:contact@bikawo.com" className={"flex min-w-0 items-center gap-3 rounded-xl border border-white/20 p-4 hover:bg-white/10 "+focus}><Mail className="h-5 w-5 shrink-0" aria-hidden="true"/><div className="min-w-0"><p className="text-xs text-white/80">Email</p><p className="break-all text-sm font-semibold">contact@bikawo.com</p></div></a>
    </div>
   </div>
   <nav aria-label={copy("Navigation de pied de page","Footer navigation")} className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
    {groups.map(group=><section key={group.id} aria-labelledby={"footer-group-"+group.id}>
     <h2 id={"footer-group-"+group.id} className="text-base font-bold">{group[language]}</h2>
     <ul className="mt-2">{group.links.map(l=><li key={l.href}><Link to={l.href} className={textLink}>{l[language]}</Link></li>)}</ul>
    </section>)}
   </nav>
   <section aria-label={copy("Les univers Bikawô","Bikawô service categories")} className="mt-7 border-t border-white/20 pt-5">
    <h2 className="text-sm font-semibold">{copy("Les univers Bikawô","Bikawô service categories")}</h2>
    <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{serviceLinks.map(l=><li key={l.href}><Link to={l.href} className={textLink}>{l.name}</Link></li>)}</ul>
   </section>
   <div className="mt-7 grid gap-6 border-t border-white/20 pt-6 lg:grid-cols-[1fr_auto] lg:items-center">
    <div className="space-y-3">
     <div className="flex items-start gap-2 text-sm text-white/85"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true"/><span>{copy("Adresse administrative :","Registered address:")} 231 rue Saint-Honoré, 75001 Paris</span></div>
     <p className="max-w-2xl text-xs leading-relaxed text-white/80">{copy("Photographies illustratives ; les personnes représentées ne sont pas identifiées comme clients ou intervenants Bikawô.","Illustrative photography; people pictured are not identified as Bikawô clients or providers.")}</p>
     <Link to="/contact" className={"inline-flex min-h-9 items-center gap-2 text-sm font-semibold hover:underline "+focus}>{copy("Une question ? Parlons-en.","A question? Let’s talk.")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
    </div>
    <div className="flex flex-wrap items-center gap-4">
     <a href="https://www.servicesalapersonne.gouv.fr" target="_blank" rel="noopener noreferrer" className={"rounded-md "+focus} aria-label={copy("Informations officielles sur les services à la personne","Official information on personal services")}><img src={traceurSap} alt={copy("Services à la personne","Personal services")} className="w-[72px] rounded-sm bg-white object-contain" loading="lazy" decoding="async"/></a>
     <div className="flex flex-wrap gap-2">{socialLinks.map(({icon:Icon,href,name})=><a key={href} href={href} target="_blank" rel="noopener noreferrer" aria-label={name} className={"flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 hover:bg-white/10 "+focus}><Icon className="h-5 w-5" aria-hidden="true"/></a>)}</div>
    </div>
   </div>
   <div className="mt-5"><InstallPrompt/></div>
  </div>
  <div className="border-t border-white/20 bg-black/10">
   <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
    <nav aria-label={copy("Informations légales","Legal information")} className="flex flex-wrap gap-x-5 gap-y-1">
     {legalLinks.map(l=><Link key={l.href} to={l.href} className={textLink}>{l[language]}</Link>)}
     <button type="button" onClick={()=>window.dispatchEvent(new CustomEvent("openCookieSettings"))} className={textLink+" font-semibold underline underline-offset-4"}>{copy("Gérer mes cookies","Manage cookies")}</button>
    </nav>
    <p className="mt-2 text-xs text-white/80">© {new Date().getFullYear()} Bikawô. {copy("Tous droits réservés.","All rights reserved.")}</p>
   </div>
  </div>
 </footer>;
}
