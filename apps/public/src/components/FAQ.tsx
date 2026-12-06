import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ChevronDown, Search, X, MessageCircle, Phone } from "lucide-react";
import EditorialPageHero from "@/components/editorial/EditorialPageHero";
import { helpCategories, helpQuestions } from "@/data/helpCenter";

const normalize=(text:string)=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export default function FAQ(){
 const {i18n}=useTranslation();
 const language=(i18n.resolvedLanguage||i18n.language||"fr").startsWith("en")?"en":"fr";
 const copy=(fr:string,en:string)=>language==="en"?en:fr;
 const [search,setSearch]=useState("");
 const [category,setCategory]=useState("all");
 const [openId,setOpenId]=useState<string|null>(null);
 const tokens=normalize(search).split(" ").filter(Boolean);
 const filtered=helpQuestions.filter(q=>{
  if(category!=="all"&&q.category!==category)return false;
  const group=helpCategories.find(c=>c.id===q.category);
  const haystack=normalize([q.question.fr,q.question.en,q.answer.fr,q.answer.en,q.keywords,group?.label.fr||"",group?.label.en||""].join(" "));
  return tokens.every(token=>haystack.includes(token));
 });
 const reset=()=>{setSearch("");setCategory("all");setOpenId(null);};
 const choose=(id:string)=>{setCategory(id);setOpenId(null);};
 const button="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";
 return <section className="bg-background">
  <EditorialPageHero eyebrow={copy("Centre d’aide Bikawô","Bikawô help centre")} title={copy("Comment pouvons-nous","How can we")} accent={copy("vous aider ?","help you?")} description={copy("Retrouvez les réponses à vos questions, avant, pendant et après une réservation.","Find answers to your questions before, during and after a booking.")}>
   <div role="search" aria-label={copy("Rechercher dans le centre d’aide","Search help centre")} className="max-w-2xl" data-clarity-mask="true">
    <label htmlFor="help-search" className="block text-sm font-semibold">{copy("Rechercher une réponse","Search for an answer")}</label>
    <div className="mt-2 flex min-h-14 items-center gap-3 rounded-xl border border-border bg-background px-4 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
     <Search className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>
     <input id="help-search" type="search" value={search} maxLength={150} autoComplete="off" onChange={e=>{setSearch(e.target.value);setOpenId(null);}} placeholder={copy("Ex. remboursement, package, mot de passe…","E.g. refund, package, password…")} className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none" aria-describedby="help-search-hint"/>
     {search&&<button type="button" onClick={()=>{setSearch("");setOpenId(null);}} className="rounded-lg p-2 text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" aria-label={copy("Effacer la recherche","Clear search")}><X className="h-5 w-5" aria-hidden="true"/></button>}
    </div>
    <p id="help-search-hint" className="mt-2 text-xs text-muted-foreground">{copy("Recherche locale, sans envoi de votre texte. N’y saisissez aucune donnée personnelle.","Local search without sending your text. Do not enter personal data.")}</p>
   </div>
  </EditorialPageHero>
  <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
   <section aria-labelledby="help-topics">
    <h2 id="help-topics" className="text-2xl font-bold tracking-tight">{copy("Choisissez votre sujet","Choose your topic")}</h2>
    <div className="mt-4 flex flex-wrap gap-2" aria-label={copy("Filtrer les questions","Filter questions")}>
     {[{id:"all",label:{fr:"Tous les sujets",en:"All topics"}},...helpCategories].map(c=><button key={c.id} type="button" aria-pressed={category===c.id} onClick={()=>choose(c.id)} className={"min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary "+(category===c.id?"border-primary bg-primary text-primary-foreground":"border-border bg-background text-foreground hover:border-primary/60")}>{c.label[language]}</button>)}
    </div>
   </section>
   <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <section aria-labelledby="help-results" className="min-w-0">
     <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
      <h2 id="help-results" className="text-xl font-bold">{copy("Questions et réponses","Questions and answers")}</h2>
      <p role="status" className="text-sm text-muted-foreground">{filtered.length} {copy(filtered.length===1?"réponse":"réponses",filtered.length===1?"answer":"answers")}</p>
     </div>
     {!filtered.length?<div className="mt-5 rounded-2xl border border-border bg-card p-6">
      <h3 className="text-lg font-bold">{copy("Nous n’avons pas trouvé de réponse.","We couldn’t find an answer.")}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{copy("Essayez un autre mot-clé, changez de sujet ou contactez notre équipe.","Try another keyword, change the topic or contact our team.")}</p>
      <button type="button" onClick={reset} className="mt-4 min-h-11 rounded-xl border border-border px-4 font-semibold text-primary hover:border-primary">{copy("Afficher tous les sujets","Show all topics")}</button>
     </div>:helpCategories.map(group=>{
      const rows=filtered.filter(q=>q.category===group.id);
      if(!rows.length)return null;
      return <div key={group.id} className="mt-7">
       <h3 className="mb-3 text-lg font-bold">{group.label[language]}</h3>
       <div className="space-y-2">{rows.map(q=>{
        const open=openId===q.id;
        return <article key={q.id} className="overflow-hidden rounded-xl border border-border bg-card">
         <h4><button id={"help-question-"+q.id} type="button" aria-expanded={open} aria-controls={"help-answer-"+q.id} onClick={()=>setOpenId(open?null:q.id)} className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-4 text-left text-sm font-semibold hover:bg-muted/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary sm:px-5 sm:text-base">
          <span>{q.question[language]}</span><ChevronDown className={"h-5 w-5 shrink-0 text-primary transition-transform motion-reduce:transition-none "+(open?"rotate-180":"")} aria-hidden="true"/>
         </button></h4>
         <div id={"help-answer-"+q.id} aria-labelledby={"help-question-"+q.id} hidden={!open} className="border-t border-border px-4 py-4 sm:px-5">
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{q.answer[language]}</p>
          {!!q.links?.length&&<div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">{q.links.map(l=><Link key={l.to} to={l.to} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">{l.label[language]}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>)}</div>}
         </div>
        </article>;
       })}</div>
      </div>;
     })}
    </section>
    <aside className="space-y-4 rounded-2xl bg-[#fbf8f3] p-5 dark:bg-card sm:p-6" aria-label={copy("Assistance humaine","Human support")}>
     <MessageCircle className="h-7 w-7 text-primary" aria-hidden="true"/>
     <h2 className="text-xl font-bold">{copy("Vous ne trouvez pas votre réponse ?","Can’t find your answer?")}</h2>
     <p className="text-sm leading-relaxed text-muted-foreground">{copy("Décrivez-nous votre besoin ou votre situation. Notre équipe peut vous accompagner.","Tell us about your needs or situation. Our team can help.")}</p>
     <Link to="/contact" className={button+" w-full"}>{copy("Écrire à l’équipe","Write to our team")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
     <a href="tel:+33609085390" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"><Phone className="h-4 w-4" aria-hidden="true"/>06 09 08 53 90</a>
     <p className="text-xs text-muted-foreground">{copy("9 h–18 h, heures ouvrées.","9 am–6 pm, business hours.")}</p>
     <div className="space-y-2 border-t border-border pt-4"><Link to="/espace-personnel" className="block font-semibold text-primary hover:underline">{copy("Mon espace personnel","My account")}</Link><Link to="/espace-prestataire" className="block font-semibold text-primary hover:underline">{copy("Mon espace intervenant","My provider account")}</Link></div>
    </aside>
   </div>
  </div>
 </section>;
}
