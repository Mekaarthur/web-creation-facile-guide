import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEOOptimization from '@/components/SEOOptimization';
import { blogPosts,blogCategories } from '@/data/blogPosts';
import { usePublicCopy } from '@/hooks/usePublicCopy';

const categoryEn=['Mental load','Parenting','Home organisation','Budget and tax','Everyday meals','Supporting loved ones'];
export default function Blog(){
  const {copy,isEnglish}=usePublicCopy();
  const [category,setCategory]=useState('');
  const [search,setSearch]=useState('');
  const normal=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const items=blogPosts.filter(p=>(!category||p.category===category)&&normal(p.title+' '+p.excerpt+' '+p.category).includes(normal(search.trim())));
  const categoryLabel=(c:string)=>isEnglish?categoryEn[blogCategories.indexOf(c)]??c:c;
  return <><Navbar/><SEOOptimization/><main className="container mx-auto max-w-6xl space-y-8 px-4 pb-12 pt-24">
    <header className="grid gap-6 rounded-3xl bg-secondary/60 p-6 md:grid-cols-2 md:p-9">
      <div className="space-y-4"><p className="text-sm font-semibold text-primary">{copy('LE MAGAZINE BIKAWÔ','THE BIKAWÔ MAGAZINE')}</p><h1 className="text-4xl font-bold">{copy('La vraie vie des familles','Real family life')}</h1><p className="text-lg text-muted-foreground">{copy('Des conseils concrets pour alléger votre quotidien, organiser votre foyer et trouver une aide qui vous ressemble.','Practical advice to simplify daily life, organise your home and find help that suits you.')}</p><Link to="/packages" className="inline-flex items-center gap-2 font-semibold text-primary">{copy('Découvrir les packages','Explore packages')} <ArrowRight className="h-4 w-4"/></Link></div>
      <img src="/seo/hero.webp" alt={copy('Une mère et sa fille dans leur cuisine','A mother and daughter in their kitchen')} width={1200} height={630} fetchPriority="high" className="w-full rounded-2xl object-cover"/>
    </header>
    {isEnglish&&<p className="text-sm text-muted-foreground">Articles are currently available in French. The navigation remains available in English.</p>}
    <section aria-label={copy('Filtrer les articles','Filter articles')} className="space-y-4">
      <label className="relative block"><Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground"/><span className="sr-only">{copy('Rechercher un article','Search articles')}</span><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={copy('Rechercher un article…','Search articles…')} className="min-h-11 w-full rounded-xl border bg-background pl-11 pr-3"/></label>
      <div className="flex flex-wrap gap-2"><button type="button" aria-pressed={!category} onClick={()=>setCategory('')} className="rounded-full border px-4 py-2 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground">{copy('Tous les articles','All articles')}</button>{blogCategories.map(c=><button key={c} type="button" aria-pressed={category===c} onClick={()=>setCategory(c)} className="rounded-full border px-4 py-2 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground">{categoryLabel(c)}</button>)}</div>
    </section>
    <section aria-live="polite"><h2 className="mb-4 text-2xl font-bold">{copy('À lire selon vos besoins','Read according to your needs')}</h2>
      {items.length===0?<p className="rounded-xl border p-5 text-muted-foreground">{copy('Aucun article correspondant. Essayez une autre recherche.','No matching articles. Try another search.')}</p>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(p=><Link key={p.slug} to={'/blog/'+p.slug} className="group flex flex-col overflow-hidden rounded-2xl border bg-card hover:border-primary"><img src={p.image} alt="" width={1200} height={630} loading="lazy" className="aspect-[16/9] w-full object-cover"/><div className="flex flex-1 flex-col space-y-3 p-5"><div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">{categoryLabel(p.category)}</span><span>{p.readTime}</span></div><h3 className="text-lg font-bold">{p.title}</h3><p className="text-sm leading-relaxed text-muted-foreground">{p.excerpt}</p><span className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-primary">{copy('Lire le guide','Read the guide')}<ArrowRight className="h-4 w-4"/></span></div></Link>)}</div>}
    </section>
    <section className="rounded-2xl bg-primary/5 p-6"><h2 className="text-xl font-bold">{copy('Et si vous commenciez par un petit programme ?','What if you started with a small plan?')}</h2><p className="mt-2 text-muted-foreground">{copy('Choisissez les tâches qui vous aideraient vraiment, selon votre budget et vos créneaux.','Choose the tasks that would really help, according to your budget and times.')}</p><Link to="/packages" className="mt-4 inline-block rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">{copy('Composer mon package','Build my package')}</Link></section>
  </main><Footer/></>;
}
