import { Link, useParams } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEOOptimization from '@/components/SEOOptimization';
import { usePublicCopy } from '@/hooks/usePublicCopy';
import { getServiceBySlug,getCityBySlug,getCitiesByDepartment,generateLocalSEOTitle,generateLocalSEODescription,generateLocalStructuredData,services } from '@/data/seoLocalData';
import seoRoutes from '@/utils/seoRoutes.json';
import { RegionalZoneLinks,regionalPath } from './RegionalServices';

const bookingPaths:Record<string,string>={
  menage:'/bika-maison','garde-enfants':'/services/kids/garde-enfants-babysitting',
  'aide-seniors':'/bika-seniors','soutien-scolaire':'/services/kids/soutien-scolaire',
  'pet-sitting':'/bika-animals',bricolage:'/services/maison/maintenance',jardinage:'/services/maison/entretien-jardins-espaces-verts'
};
// Service-specific practical guidance, not fabricated local offices or staff.
const guidance:Record<string,[string,string,string,string]> = {
 menage:['Précisez les pièces, le volume de linge et les tâches prioritaires. Le forfait produits ménagers, si nécessaire, est distinct des heures de service.','Indicate the rooms, laundry volume and priority tasks. Cleaning supplies, if needed, are separate from service hours.','Ménage et repassage','Cleaning and ironing'],
 'garde-enfants':['Indiquez l’âge des enfants, les horaires et les consignes de garde au domicile. Les conditions d’éligibilité et les qualifications nécessaires sont vérifiées.','Specify children’s ages, times and instructions for home childcare. Eligibility and required qualifications are checked.','Garde d’enfants','Childcare'],
 'aide-seniors':['Décrivez les besoins du proche, ses préférences et les tâches non médicales attendues. Les prestations doivent correspondre au périmètre autorisé.','Describe your loved one’s needs and expected non-medical tasks. Services must fit the authorised scope.','Aide aux proches','Support for loved ones'],
 'soutien-scolaire':['Précisez le niveau scolaire, les matières et les disponibilités pour organiser des séances à domicile.','Specify the school level, subjects and availability for sessions at home.','Soutien scolaire','Tutoring'],
 'pet-sitting':['Indiquez l’animal, ses habitudes et les consignes de garde. Les soins vétérinaires ne sont pas compris dans l’avantage fiscal affiché.','Specify your pet, routine and care instructions. Veterinary treatment is not included in the tax estimate.','Garde d’animaux','Pet care'],
 bricolage:['Décrivez les petits travaux et le matériel nécessaire avant de confirmer la demande. Les travaux hors périmètre ne sont pas couverts.','Describe small jobs and required equipment before confirming. Work outside the permitted scope is excluded.','Petits travaux','Small home repairs'],
 jardinage:['Précisez la surface, les tâches d’entretien et l’accès au jardin. Les limites fiscales spécifiques restent applicables.','Specify the area, maintenance tasks and garden access. Specific tax limits still apply.','Jardinage','Gardening']
};
export default function LocalServicePage(){
  const {category,slug}=useParams();
  const {copy}=usePublicCopy();
  const service=category?getServiceBySlug(category):undefined;
  const city=slug?getCityBySlug(slug):undefined;
  if(!service||!city)return <><Navbar/><SEOOptimization title="Service introuvable" noIndex/><main className="container mx-auto min-h-[50vh] px-4 py-24"><h1 className="text-2xl font-bold">{copy('Service introuvable','Service not found')}</h1><Link className="text-primary underline" to="/services">{copy('Voir les services','View services')}</Link></main><Footer/></>;
  const route=`/services/${service.slug}/${city.slug}`;
  const listed=Object.prototype.hasOwnProperty.call(seoRoutes,route);
  const zone=city.departmentCode==='60'?regionalPath:'/services/zone/'+city.departmentCode;
  const booking=bookingPaths[service.id]??'/services';
  const g=guidance[service.id];
  const label=g?copy(g[2],g[3]):service.name;
  const nearby=getCitiesByDepartment(city.departmentCode).filter(c=>c.slug!==city.slug&&Object.prototype.hasOwnProperty.call(seoRoutes,`/services/${service.slug}/${c.slug}`)).slice(0,6);
  const others=services.filter(s=>s.id!==service.id&&Object.prototype.hasOwnProperty.call(seoRoutes,`/services/${s.slug}/${city.slug}`));
  return <><Navbar/><SEOOptimization title={generateLocalSEOTitle(service,city)} description={generateLocalSEODescription(service,city)} noIndex={!listed} structuredData={listed?generateLocalStructuredData(service,city):undefined}/>
    <main className="container mx-auto max-w-6xl space-y-8 px-4 pb-12 pt-24">
      <nav className="text-sm text-muted-foreground"><Link className="text-primary" to="/services">{copy('Services','Services')}</Link> / <Link to={zone}>{city.department}</Link> / {city.name}</nav>
      <header className="grid gap-6 rounded-2xl bg-secondary/50 p-6 md:grid-cols-2 md:p-9">
        <div className="space-y-4"><p className="flex items-center gap-2 text-sm font-semibold text-primary"><MapPin className="h-4 w-4"/>{city.name} ({city.departmentCode})</p>
          <h1 className="text-3xl font-bold sm:text-4xl">{label} {copy('à','in')} {city.name}</h1>
          <p className="text-muted-foreground">{copy('Choisissez votre adresse, vos heures et vos créneaux. Bikawô recherche les intervenants pouvant réaliser votre prestation et confirme le planning.','Choose your address, hours and preferred times. Bikawô looks for suitable professionals and confirms the schedule.')}</p>
          <div className="flex flex-wrap gap-2"><Link to={booking} className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">{copy('Choisir ma prestation','Choose my service')} <ArrowRight className="inline h-4 w-4"/></Link><Link to="/packages" className="rounded-xl border bg-background px-5 py-3 font-semibold">{copy('Composer un package','Build a package')}</Link></div>
        </div><img src="/seo/hero.webp" alt={copy('Une famille à domicile','A family at home')} width={1200} height={630} fetchPriority="high" className="w-full rounded-xl object-cover"/>
      </header>
      <section className="rounded-xl border bg-card p-5"><h2 className="text-xl font-bold">{copy('Préparer votre réservation','Prepare your booking')}</h2><p className="mt-2 text-muted-foreground">{g?copy(g[0],g[1]):copy('Décrivez votre besoin à Bikawô.','Tell Bikawô what you need.')}</p><p className="mt-3 text-sm text-muted-foreground">{copy('Les créneaux souhaités ne garantissent pas une affectation immédiate. Si un package prépayé ne peut être assuré, il est intégralement remboursé.','Requested times do not guarantee immediate assignment. An unfulfilled prepaid package is fully refunded.')}</p><Link to="/contact" className="mt-3 inline-block font-semibold text-primary underline">{copy('Nous contacter','Contact us')}</Link></section>
      <section className="rounded-xl border p-5"><h2 className="text-xl font-bold">{copy('Tarif et crédit d’impôt annuel','Price and annual tax relief')}</h2><p className="mt-2 text-muted-foreground">{copy('Le prix total est indiqué avant règlement. Les prestations fiscalement admissibles peuvent ouvrir droit à un crédit d’impôt annuel sous conditions ; aucune avance immédiate n’est actuellement disponible.','The total price is shown before payment. Eligible services may qualify for annual tax relief subject to conditions; immediate advance is currently unavailable.')}</p><Link to="/credit-impot" className="mt-3 inline-block text-primary underline">{copy('Voir les conditions','See conditions')}</Link></section>
      {(nearby.length>0||others.length>0)&&<section><h2 className="text-xl font-bold">{copy('Autres services et communes','Other services and towns')}</h2><div className="mt-3 flex flex-wrap gap-2">{nearby.map(c=><Link key={c.slug} className="rounded-lg border px-3 py-2 text-sm hover:border-primary" to={`/services/${service.slug}/${c.slug}`}>{c.name}</Link>)}{others.map(s=><Link key={s.slug} className="rounded-lg border px-3 py-2 text-sm hover:border-primary" to={`/services/${s.slug}/${city.slug}`}>{s.shortName}</Link>)}</div></section>}
      <RegionalZoneLinks/>
    </main><Footer/></>;
}
