import {Link,useLocation} from "react-router-dom";
import {useAuth} from "@/hooks/useAuth";
import {cn} from "@/lib/utils";
const reservations=[{slug:"reservations",label:"À l’unité"},{slug:"programmes",label:"Packages",adminOnly:true},{slug:"missions",label:"Missions"},{slug:"matching",label:"Affectations"},{slug:"demandes",label:"Demandes"}];
const finance=[{slug:"finance",label:"Synthèse financière",adminOnly:true},{slug:"payments",label:"Paiements"},{slug:"invoices",label:"Factures et fiscalité"}];
const providers=[{slug:"providers",label:"Profils"},{slug:"applications",label:"Candidatures",noCP:true},{slug:"package-prestataires",label:"Compétences, planning et SAP",adminOnly:true}];
const aliases:Record<string,string>={paiements:"payments",factures:"invoices",prestataires:"providers",candidatures:"applications"};
export default function AdminWorkspaceNav(){
 const {hasRole}=useAuth();const admin=hasRole("admin");const loc=useLocation();const raw=loc.pathname.replace(/\/$/,"").split("/").pop()??"";const slug=aliases[raw]??raw;
 const group=[{name:"Réservations et opérations",items:reservations},{name:"Finance et documents",items:finance},{name:"Réseau de prestataires",items:providers}].find(g=>g.items.some(x=>x.slug===slug));
 if(!group)return null;
 if(group.items===finance&&!admin&&(hasRole("agent_operationnel")||hasRole("support_client")||hasRole("moderator")))return null;
 if(group.items===providers&&!admin&&hasRole("support_client"))return null;
 const items=group.items.filter(x=>{const flags=x as {adminOnly?:boolean;noCP?:boolean};return (!flags.adminOnly||admin)&&(!flags.noCP||admin||!hasRole("comptable_partenaire"));});
 return <nav aria-label={group.name} className="mb-5 rounded-xl border bg-card p-3"><p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.name}</p><div className="flex flex-wrap gap-1">{items.map(x=><Link key={x.slug} to={"/modern-admin/"+x.slug} aria-current={slug===x.slug?"page":undefined} className={cn("rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary",slug===x.slug?"bg-primary/10 text-primary":"text-muted-foreground")}>{x.label}</Link>)}</div></nav>;
}
