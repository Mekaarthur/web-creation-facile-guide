import { Link, useParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEOOptimization from '@/components/SEOOptimization';
import { usePublicCopy } from '@/hooks/usePublicCopy';
import { cities } from '@/data/seoLocalData';
import regions from '@/data/seoRegions.json';
import seoRoutes from '@/utils/seoRoutes.json';
import { ArrowRight, MapPin } from 'lucide-react';

export const regionalPath='/services/zone/ile-de-france';
const data=regions as Record<string,{name:string;code:string;intro:string}>;
export function RegionalZoneLinks(){
  const {copy}=usePublicCopy();
  return <section className="rounded-2xl border bg-card p-5 sm:p-7">
    <h2 className="text-xl font-bold">{copy('Services dans toute l’Île-de-France','Services across Île-de-France')}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{copy('Choisissez votre département. Même si votre commune ne figure pas dans la liste, vous pouvez renseigner son adresse lors de votre réservation.','Choose your department. You can enter your address when booking even if your town is not listed.')}</p>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {Object.entries(data).filter(([k])=>k!=='ile-de-france').map(([k,r])=><Link key={k} to={'/services/zone/'+k} className="rounded-lg border p-3 text-sm font-medium hover:border-primary">{r.name} ({r.code})</Link>)}
    </div><Link to={regionalPath} className="mt-4 inline-flex items-center gap-2 font-semibold text-primary">{copy('Toutes nos zones','All our areas')}<ArrowRight className="h-4 w-4"/></Link>
  </section>;
}
export default function RegionalServices(){
  const {slug=''}=useParams();
  const {copy,isEnglish}=usePublicCopy();
  const region=data[slug];
  if(!region)return <><Navbar/><main className="container mx-auto min-h-[50vh] px-4 py-24"><SEOOptimization title="Zone introuvable" noIndex/><h1 className="text-2xl font-bold">{copy('Zone introuvable','Area not found')}</h1><Link className="text-primary underline" to={regionalPath}>{copy('Voir toutes les zones','View all areas')}</Link></main><Footer/></>;
  const regional=slug==='ile-de-france';
  const towns=cities.filter(c=>c.departmentCode===region.code);
  const services=[
    ['Ménage et repassage','Cleaning and ironing','/bika-maison','Entretien du foyer, linge et tâches ménagères.','Household cleaning and laundry.'],
    ['Garde d’enfants','Childcare','/bika-kids','Entretien du quotidien et garde selon les conditions applicables.','Childcare according to applicable conditions.'],
    ['Préparation de repas','Meal preparation','/services/maison/batch-cooking','Préparez vos repas à domicile selon vos habitudes.','Prepare meals at home to suit your needs.'],
    ['Assistance administrative','Administrative assistance','/services/vie/services-administratifs-familiaux','Organisez les démarches et documents du foyer.','Organise household paperwork.'],
    ['Aide aux proches','Support for loved ones','/bika-seniors','Une aide au quotidien selon les besoins et la prestation.','Everyday assistance according to needs and service.'],
    ['Packages personnalisables','Customisable packages','/packages','Combinez plusieurs services et choisissez vos créneaux.','Combine services and choose your times.']
  ];
  return <><Navbar/><SEOOptimization/><main className="container mx-auto max-w-6xl space-y-10 px-4 pb-12 pt-24">
    <nav className="text-sm text-muted-foreground"><Link to="/services" className="text-primary">{copy('Services','Services')}</Link> / <Link to={regionalPath}>{copy('Île-de-France','Île-de-France')}</Link>{!regional&&' / '+region.name}</nav>
    <header className="grid gap-5 rounded-2xl bg-secondary/50 p-6 md:grid-cols-2 md:p-9">
      <div className="space-y-4"><p className="flex items-center gap-2 text-sm font-semibold text-primary"><MapPin className="h-4 w-4"/>{region.name}</p><h1 className="text-3xl font-bold sm:text-4xl">{copy('Services à domicile','Home services')} {slug==='75'?copy('à','in'):copy('en','in')} {region.name}</h1>
      <p className="text-muted-foreground">{isEnglish?'Choose services and times that fit your household. Enter your address and Bikawô will look for professionals to arrange the visits.':region.intro}</p>
      <p className="text-sm text-muted-foreground">{copy('Vous pouvez réserver sans intervenant déjà affecté. Le planning est confirmé après recherche ; si un package ne peut être assuré, remboursement intégral.','You can book without an assigned professional. Your schedule is confirmed after assignment; if a package cannot be fulfilled, it is fully refunded.')}</p>
      <div className="flex flex-wrap gap-2"><Link to="/packages" className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">{copy('Composer mon package','Build my package')}</Link><Link to="/services" className="rounded-xl border bg-background px-5 py-3 font-semibold">{copy('Réserver à l’unité','Book a single service')}</Link></div></div>
      <img src="/seo/family.webp" alt={copy('Une famille à la maison','A family at home')} width={1200} height={630} className="h-full w-full rounded-xl object-cover" fetchPriority="high"/>
    </header>
    <section><h2 className="text-2xl font-bold">{copy('Choisissez vos prestations','Choose your services')}</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{services.map(([fr,en,to,desc,descEn])=><Link key={to} to={to} className="rounded-xl border bg-card p-5 hover:border-primary"><h3 className="font-semibold">{copy(fr,en)}</h3><p className="mt-2 text-sm text-muted-foreground">{copy(desc,descEn)}</p><span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary">{copy('Découvrir','Explore')}<ArrowRight className="h-4 w-4"/></span></Link>)}</div></section>
    {!regional&&<section><h2 className="text-2xl font-bold">{copy('Exemples de communes','Example towns')} — {region.name}</h2><p className="mt-2 text-sm text-muted-foreground">{copy('Cette liste est indicative, pas une limite de réservation.','This list is illustrative, not a booking limit.')}</p><div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">{towns.map(t=>{const entries=Object.entries(seoRoutes).filter(([r])=>r.startsWith('/services/')&&r.endsWith('/'+t.slug)&&!r.startsWith('/services/zone/'));return <div key={t.slug} className="rounded-xl border p-4"><h3 className="font-semibold">{t.name}</h3>{entries.length?entries.map(([r,e])=><Link key={r} to={r} className="mt-1 block text-sm text-primary underline">{e.title.split(' à ')[0]}</Link>):<Link to="/services" className="mt-1 block text-sm text-primary underline">{copy('Choisir un service','Choose a service')}</Link>}</div>})}</div></section>}
    <section className="rounded-xl border bg-emerald-500/5 p-5"><h2 className="font-bold">{copy('Tarifs et avantage fiscal annuel','Prices and annual tax credit')}</h2><p className="mt-2 text-sm text-muted-foreground">{copy('Le prix est calculé selon les prestations choisies. Crédit d’impôt potentiel sur les dépenses admissibles, sous conditions ; le total reste payable à la réservation, sans avance immédiate.','Price depends on selected services. Eligible expenses may qualify for annual tax relief; the full price is payable without immediate advance.')}</p><Link to="/credit-impot" className="mt-3 inline-block text-sm font-semibold text-primary underline">{copy('Comprendre le crédit d’impôt','Learn about tax credit')}</Link></section>
    <RegionalZoneLinks/>
  </main><Footer/></>;
}
