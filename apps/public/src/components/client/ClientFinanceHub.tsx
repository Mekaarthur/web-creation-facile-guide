import { Link,useSearchParams } from "react-router-dom";
import type { ReactNode } from "react";
import { ArrowRight,CreditCard,FileText,Receipt,Info,HelpCircle } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { familyProgramsEnabled } from "@/hooks/useClientFamilyPrograms";
import FamilyProgramList from "@/components/FamilyProgramList";
import ModernInvoiceManagement from "@/components/ModernInvoiceManagement";
import PaymentMethodsManager from "@/components/PaymentMethodsManager";
import AttestationsManager from "@/components/AttestationsManager";
import FamilyPackageAnnualStatements from "@/components/FamilyPackageAnnualStatements";
import { TaxCreditSavings } from "@/components/client/TaxCreditSavings";
import { cn } from "@/lib/utils";

const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";
function FinanceSection({title,description,children}:{title:string;description:string;children:ReactNode}){
  return <section className="min-w-0 space-y-3">
    <div className="rounded-xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>
    {children}
  </section>;
}
export default function ClientFinanceHub({clientId,view,showEstimate}:{clientId:string;view:"paiements"|"attestations";showEstimate:boolean}){
  const {copy}=usePublicCopy();
  const [params,setParams]=useSearchParams();
  const requested=params.get("financeView");
  const selected=requested==="methods"?"methods":requested==="packages"&&familyProgramsEnabled?"packages":requested==="invoices"?"invoices":"all";
  function changeFilter(next:string){
    const p=new URLSearchParams(params);
    if(next==="all")p.delete("financeView");else p.set("financeView",next);
    setParams(p,{replace:true});
  }
  const filters=[
    {key:"all",label:copy("Tout","All")},
    ...(familyProgramsEnabled?[{key:"packages",label:copy("Packages","Packages")}]:[]),
    {key:"invoices",label:copy("Factures","Invoices")},
    {key:"methods",label:copy("Moyens de paiement","Payment methods")},
  ];
  return <div className="space-y-5">
    <section className={card}>
      <div className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">{view==="paiements"?<CreditCard aria-hidden="true" className="h-5 w-5"/>:<FileText aria-hidden="true" className="h-5 w-5"/>}</span><div><h2 className="text-lg font-semibold">{copy("Paiements et documents","Payments and documents")}</h2><p className="mt-1 text-sm text-muted-foreground">{copy("Retrouvez les informations financières et les documents disponibles dans votre compte.","Find financial information and documents available in your account.")}</p></div></div>
      <nav aria-label={copy("Navigation financière","Financial navigation")} className="mt-4 flex flex-wrap gap-2">
        <Link to="/espace-personnel?tab=paiements" aria-current={view==="paiements"?"page":undefined} className={cn("inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold",view==="paiements"?"border-primary bg-primary/10 text-primary":"hover:bg-muted")}><Receipt className="h-4 w-4" aria-hidden="true"/>{copy("Paiements et factures","Payments and invoices")}</Link>
        <Link to="/espace-personnel?tab=attestations" aria-current={view==="attestations"?"page":undefined} className={cn("inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold",view==="attestations"?"border-primary bg-primary/10 text-primary":"hover:bg-muted")}><FileText className="h-4 w-4" aria-hidden="true"/>{copy("Attestations","Statements")}</Link>
      </nav>
      {view==="paiements"&&<div role="group" aria-label={copy("Filtrer les rubriques financières","Filter financial sections")} className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">{filters.map(f=><button type="button" key={f.key} aria-pressed={selected===f.key} onClick={()=>changeFilter(f.key)} className={cn("min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold",selected===f.key?"border-primary bg-primary text-primary-foreground":"hover:bg-muted")}>{f.label}</button>)}</div>}
    </section>
    {view==="paiements"?<>
      {familyProgramsEnabled&&(selected==="all"||selected==="packages")&&<FinanceSection title={copy("Règlements des programmes familiaux","Family programme payments")} description={copy("Suivez le règlement et les informations de remboursement disponibles pour vos packages.","Track payments and available refund information for your packages.")}><FamilyProgramList clientId={clientId} view="payments"/></FinanceSection>}
      {(selected==="all"||selected==="invoices")&&<FinanceSection title={copy("Factures enregistrées","Recorded invoices")} description={copy("Consultez les factures de votre compte. Les montants facturés ne constituent pas un relevé consolidé des encaissements ou des remboursements.","View invoices in your account. Invoiced amounts are not a consolidated record of payments or refunds.")}><ModernInvoiceManagement/></FinanceSection>}
      {(selected==="all"||selected==="methods")&&<details open={selected==="methods"} className={card}><summary className="cursor-pointer font-semibold">{copy("Mes moyens de paiement","My payment methods")}</summary><div className="mt-4"><PaymentMethodsManager/></div></details>}
    </>:<>
      <div className="flex gap-3 rounded-2xl border border-border bg-card p-4 text-sm"><Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><p className="text-muted-foreground">{copy("Seuls les documents disponibles dans votre espace peuvent être consultés. Une estimation n’est ni une attestation fiscale ni une confirmation de vos droits.","Only documents available in your account can be viewed. An estimate is neither a tax statement nor confirmation of entitlement.")}</p></div>
      <FinanceSection title={copy("Mes attestations disponibles","My available statements")} description={copy("Retrouvez les documents associés à votre compte.","Find documents associated with your account.")}><AttestationsManager/></FinanceSection>
      {import.meta.env.VITE_FAMILY_PROGRAMS_TEST_ENABLED==="true"&&<FinanceSection title={copy("Documents des programmes familiaux","Family programme documents")} description={copy("Consultez les documents disponibles pour vos programmes.","View available programme documents.")}><FamilyPackageAnnualStatements clientId={clientId}/></FinanceSection>}
      <details open={showEstimate} className={card}><summary className="cursor-pointer font-semibold">{copy("Estimation indicative du crédit d’impôt annuel","Indicative annual tax credit estimate")}</summary><p className="mt-3 text-sm text-muted-foreground">{copy("Cet outil donne une estimation à partir des prestations enregistrées ; il ne vérifie pas votre situation fiscale ni les remboursements définitifs.","This tool estimates from recorded services; it does not verify your tax circumstances or final refunds.")}</p><div className="mt-4"><TaxCreditSavings/></div></details>
    </>}
    <section className={card+" flex flex-wrap items-center justify-between gap-3"}><div className="flex gap-3"><HelpCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h2 className="font-semibold">{copy("Une question sur un paiement ou un document ?","A question about a payment or document?")}</h2><p className="mt-1 text-sm text-muted-foreground">{copy("Contactez l’équipe Bikawô sans transmettre vos coordonnées bancaires dans un message.","Contact the Bikawô team without sending bank details in a message.")}</p></div></div><Link to="/contact" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">{copy("Contacter Bikawô","Contact Bikawô")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link></section>
  </div>;
}
