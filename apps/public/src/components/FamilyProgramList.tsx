import {usePublicCopy} from "@/hooks/usePublicCopy";
import {localizedOffer,localizedService} from "@/utils/packagePresentation";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, CreditCard, MessageCircle, ArrowRight } from "lucide-react";
import FamilyPackageChat from "./FamilyPackageChat";
import { supabase } from "@/integrations/supabase/client";
import { familyPackages, packageServices } from "@/utils/familyPackages";
import { familyDatabase, familyProgramStatus, useClientFamilyPrograms, type FamilyProgram } from "@/hooks/useClientFamilyPrograms";

const date = new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"});
const euros = new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"});
const labels:Record<string,string>={reschedule:"Report",exchange:"Échange",cancel:"Annulation",incident:"Signalement"};
const button="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50";
const secondary="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:border-primary disabled:opacity-50";
const field="min-h-10 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
const offerName=(program:FamilyProgram)=>familyPackages.find(offer=>offer.slug===program.offer)?.name??program.offer;

function ChangeForm({program,busy,onSubmit}:{program:FamilyProgram;busy:boolean;onSubmit:(event:React.FormEvent<HTMLFormElement>,id:string)=>void}) {
  const {isEnglish,locale}=usePublicCopy();
  const date=new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"});
  const [kind,setKind]=useState(program.status==="completed"?"incident":"reschedule");
  const kinds=program.status==="completed"?[["incident","Signalement"]]:Object.entries(labels);
  const selectable=program.family_program_visits.filter(visit=>kind==="incident"||kind==="cancel"||
    (visit.status!=="cancelled"&&visit.status!=="completed"&&Date.parse(visit.starts_at)>Date.now()&&(kind!=="exchange"||Date.parse(visit.starts_at)>=Date.now()+72*3600_000)));
  return (
    <form className="mt-4 grid gap-3 rounded-xl bg-muted/30 p-4" onSubmit={event=>onSubmit(event,program.id)}>
      <label className="grid gap-1 text-sm font-medium">Type de demande
        <select className={field} name="kind" value={kind} onChange={event=>setKind(event.target.value)}>
          {kinds.map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {kind==="cancel"?<p className="rounded-lg border bg-background p-3 text-sm">La demande d’annulation concerne l’ensemble du package.</p>:<label className="grid gap-1 text-sm font-medium">Intervention concernée
        <select key={kind} className={field} name="visit" required>
          <option value="">Choisissez une intervention</option>
          {selectable.map(visit=><option key={visit.id} value={visit.id}>{date.format(new Date(visit.starts_at))} · {localizedService(visit.service_code,isEnglish)}</option>)}
        </select>
      </label>}
      {kind==="exchange"&&<p className="text-xs text-muted-foreground">Demandez un échange au moins 72 h avant l’intervention.</p>}
      <label className="grid gap-1 text-sm font-medium">Précisez votre demande
        <textarea className={field} name="body" required maxLength={1500} rows={3} />
      </label>
      <button type="submit" className={button} disabled={busy}>Transmettre à Bikawô</button>
    </form>
  );
}

export default function FamilyProgramList({clientId,view="programs"}:{clientId:string;view?:"programs"|"messages"|"requests"|"payments"}) {
 const {copy,isEnglish,locale}=usePublicCopy();
 const euros=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"});const date=new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"});
  const query=useClientFamilyPrograms(clientId);
  const {programs=[],contacts=[],replacementNames={},contactsUnavailable=false}=query.data??{};
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  async function pay(programId:string) {
    setBusy(true);setNotice("");
    try {
      const {data,error}=await supabase.functions.invoke("family-program-payment",{body:{programId}});
      if(error||!data?.url){
        const response=error && "context" in error && error.context instanceof Response ? await error.context.json().catch(()=>null):null;
        setNotice(typeof response?.error==="string"?response.error:"Le règlement est indisponible. Réessayez dans quelques instants.");
        return;
      }
      window.location.assign(data.url);
    }catch{setNotice("Impossible de rejoindre Stripe.");}finally{setBusy(false);}
  }
  async function sendRequest(event:React.FormEvent<HTMLFormElement>,programId:string) {
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    setBusy(true);setNotice("");
    try {
      const {error}=await familyDatabase.rpc("request_family_package_change",{
        p_program:programId,p_visit:values.get("visit")||null,p_kind:values.get("kind"),p_body:values.get("body"),
      });
      if(error) setNotice(error.message);
      else {form.reset();setNotice("Demande transmise à Bikawô.");await query.refetch();}
    }catch{setNotice("Impossible de transmettre la demande.");}finally{setBusy(false);}
  }
  async function answerProposal(id:string,accepted:boolean) {
    setBusy(true);setNotice("");
    try {
      const {data,error}=await familyDatabase.rpc("respond_family_package_visit_change",{p_proposal:id,p_accept:accepted});
      setNotice(error?.message??(data==="accepted"?"Modification confirmée.":data==="declined"?"Proposition refusée. Le rendez-vous initial reste prévu.":"Cette proposition a expiré."));
      if(!error)await query.refetch();
    }catch{setNotice("Impossible d’enregistrer votre réponse.");}finally{setBusy(false);}
  }
  const title={programs:copy("Mes packages","My packages"),messages:copy("Messages des packages","Package messages"),requests:copy("Demandes liées aux packages","Package requests"),payments:copy("Paiements des packages","Package payments")}[view];
  if(query.isLoading)return <section className="rounded-xl border bg-card p-5 text-sm text-muted-foreground" role="status">{copy("Chargement de vos packages…","Loading packages…")}</section>;
  if(query.isError)return <section className="rounded-xl border bg-card p-5"><p role="alert">{copy("Impossible de charger vos packages.","Unable to load packages.")}</p><button className={secondary+" mt-3"} onClick={()=>void query.refetch()}>{copy("Réessayer","Retry")}</button></section>;
  if(view==="messages"&&!contacts.length&&!contactsUnavailable)return <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{copy("Les conversations s’ouvrent après confirmation de vos intervenants.","Conversations open after your professionals are confirmed.")}</p></section>;
  if(!programs.length)return <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{copy("Vous n’avez pas encore de package.","You have no packages yet.")}</p>{view==="programs"&&<Link to="/packages" className={button+" mt-4"}>{copy("Découvrir les packages","Explore packages")} <ArrowRight className="h-4 w-4"/></Link>}</section>;

  return <section className="space-y-4">
    <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">{title}</h2><button className="text-sm font-semibold text-primary hover:underline" onClick={()=>void query.refetch()}>{copy("Actualiser","Refresh")}</button></div>
    {notice&&<p className="rounded-xl border bg-card p-3 text-sm" role="status">{notice}</p>}
    {contactsUnavailable&&view==="messages"&&<p className="text-sm text-muted-foreground" role="alert">{copy("Les contacts sont temporairement indisponibles.","Contacts temporarily unavailable.")}</p>}
    {programs.map(program=>{
      const programContacts=contacts.filter(contact=>program.family_program_visits.some(visit=>visit.id===contact.visit_id));
      if(view==="messages"&&!programContacts.length)return null;
      return <article key={program.id} className="rounded-2xl border border-border bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h3 className="text-lg font-bold">{familyPackages.find(o=>o.slug===program.offer)?localizedOffer(familyPackages.find(o=>o.slug===program.offer)!,isEnglish).name:offerName(program)}</h3><span className="mt-1 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{isEnglish?({"Paiement attendu":"Awaiting payment","Annulé et remboursé":"Cancelled and refunded","Remboursement en cours":"Refund in progress","Paiement reçu · affectation en cours":"Paid · assignment in progress","Remboursement à traiter":"Refund pending","Affectation en cours":"Assignment in progress","Créneaux acceptés":"Times accepted","Confirmé":"Confirmed","Terminé":"Completed","Annulé":"Cancelled"} as Record<string,string>)[familyProgramStatus(program)]??familyProgramStatus(program):familyProgramStatus(program)}</span></div>
          {(view==="programs"||view==="payments")&&<p className="text-lg font-bold">{euros.format(program.total_cents/100)}</p>}
        </div>
        {(view==="programs"||view==="payments")&&!program.paid_at&&(program.status==="covered"||program.status==="awaiting_payment")&&
          <button className={button+" mt-4"} disabled={busy} onClick={()=>void pay(program.id)}><CreditCard className="h-4 w-4"/>{program.pay_before_assignment?copy("Payer en ligne","Pay online"):copy("Régler en mode test","Pay in test mode")}</button>}
        {view==="payments"&&<p className="mt-3 text-sm text-muted-foreground">{program.full_refund_status==="succeeded"?copy("Le remboursement intégral a été confirmé par Stripe.","The full refund was confirmed by Stripe."):program.paid_at?copy("Encaissement enregistré.","Payment recorded."): copy("Aucun encaissement confirmé.","No confirmed payment.")}</p>}
        {view==="programs"&&<>
          <ul className="mt-5 divide-y divide-border/70">
            {[...program.family_program_visits].sort((a,b)=>a.starts_at.localeCompare(b.starts_at)).map(visit=>{
              const contact=programContacts.find(entry=>entry.visit_id===visit.id);
              return <li key={visit.id} className="flex gap-3 py-3"><CalendarDays className="mt-1 h-5 w-5 shrink-0 text-primary"/><div className="min-w-0"><p className="font-semibold">{localizedService(visit.service_code,isEnglish)} {visit.status==="cancelled"?copy("· Annulée","· Cancelled"):""}</p><p className="text-sm text-muted-foreground">{date.format(new Date(visit.starts_at))}</p><p className="text-sm text-muted-foreground">{contact?.provider_name??(visit.status==="cancelled"?"":copy("Intervenant à confirmer","Professional to be confirmed"))}</p></div></li>;
            })}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/espace-personnel?tab=calendrier" className={secondary}>{copy("Voir le planning","View schedule")}</Link>
            <Link to="/espace-personnel?tab=messages" className={secondary}><MessageCircle className="h-4 w-4"/>{copy("Messages","Messages")}</Link>
            <Link to="/espace-personnel?tab=demandes" className={secondary}>{copy("Mes demandes","My requests")}</Link>
            {["completed","cancelled"].includes(program.status)&&<Link to={`/packages/${program.offer}`} className={button}>{copy("Renouveler","Renew")}</Link>}
          </div>
        </>}
        {view==="messages"&&programContacts.map(contact=><div key={contact.proposal_id} className="mt-4 rounded-xl border p-4"><p className="font-semibold">{contact.provider_name}</p><p className="mb-3 text-xs text-muted-foreground">{localizedService(program.family_program_visits.find(v=>v.id===contact.visit_id)!.service_code,isEnglish)}</p><FamilyPackageChat proposalId={contact.proposal_id}/></div>)}
        {view==="requests"&&<>
          {!["cancelled","refund_required"].includes(program.status)&&<details className="mt-4"><summary className="cursor-pointer text-sm font-semibold text-primary">{copy("Envoyer une demande","Send a request")}</summary><ChangeForm key={program.status} program={program} busy={busy} onSubmit={sendRequest}/></details>}
          {program.family_package_changes.map(change=><div key={change.id} className="mt-4 rounded-xl border p-4">
            <p className="font-semibold">{labels[change.kind]} · {change.status==="pending"?copy("En attente","Pending"):change.status==="declined"?copy("Refusée","Declined"):copy("Réponse disponible","Response available")}</p>
            <p className="mt-2 break-words text-sm">{change.body}</p>
            {change.decision&&<p className="mt-2 break-words text-sm text-muted-foreground">Bikawô · {change.decision}</p>}
            {change.status==="pending"&&change.family_package_visit_changes.filter(proposal=>proposal.status==="offered").map(proposal=><div key={proposal.id} className="mt-3 space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
              {proposal.proposed_provider_id?<p>Remplaçant proposé : {replacementNames[proposal.id]??copy("Profil à confirmer","Profile to be confirmed")} · {date.format(new Date(proposal.proposed_start))}</p>:change.kind==="exchange"?<p>Prestation proposée : {localizedService(proposal.proposed_service,isEnglish)} · {date.format(new Date(proposal.proposed_start))}</p>:<><p>Rendez-vous actuel : {date.format(new Date(proposal.previous_start))}</p><p>Nouveau créneau : {date.format(new Date(proposal.proposed_start))}</p></>}
              <div className="flex flex-wrap gap-2"><button className={button} disabled={busy||Boolean(proposal.proposed_provider_id&&!replacementNames[proposal.id])} onClick={()=>void answerProposal(proposal.id,true)}>{copy("Accepter","Accept")}</button><button className={secondary} disabled={busy} onClick={()=>void answerProposal(proposal.id,false)}>{copy("Refuser","Decline")}</button></div>
            </div>)}
          </div>)}
        </>}
      </article>;
    })}
  </section>;
}
