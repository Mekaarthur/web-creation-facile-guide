import { Link,useParams } from 'react-router-dom';
import { ArrowLeft,ArrowRight,Clock } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEOOptimization from '@/components/SEOOptimization';
import { blogPosts } from '@/data/blogPosts';
import { usePublicCopy } from '@/hooks/usePublicCopy';

export default function BlogPost(){
  const {slug}=useParams();
  const {copy,isEnglish}=usePublicCopy();
  const post=blogPosts.find(p=>p.slug===slug);
  if(!post)return <><Navbar/><SEOOptimization title="Article introuvable" noIndex/><main className="container mx-auto min-h-[50vh] px-4 py-24"><h1 className="text-2xl font-bold">{copy('Article introuvable','Article not found')}</h1><Link to="/blog" className="text-primary underline">{copy('Retour au magazine','Back to magazine')}</Link></main><Footer/></>;
  const url='https://bikawo.com/blog/'+post.slug;
  const schema={'@context':'https://schema.org','@type':'Article',headline:post.title,description:post.description,image:'https://bikawo.com'+post.image,mainEntityOfPage:url,author:{'@type':'Organization',name:'Bikawô'},publisher:{'@id':'https://bikawo.com/#organization','@type':'Organization',name:'Bikawô'},inLanguage:'fr'};
  const related=blogPosts.filter(p=>p.slug!==post.slug).sort((a,b)=>Number(b.category===post.category)-Number(a.category===post.category)).slice(0,3);
  return <><Navbar/><SEOOptimization title={post.title} description={post.description} image={post.image} url={url} type="article" structuredData={schema}/>
    <main className="container mx-auto max-w-4xl space-y-8 px-4 pb-12 pt-24">
      <Link to="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4"/>{copy('Retour au magazine','Back to magazine')}</Link>
      <article lang="fr" className="space-y-7">
        {isEnglish&&<p className="text-sm text-muted-foreground">This article is currently available in French.</p>}
        <header className="space-y-4"><div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground"><span className="rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary">{post.category}</span><span className="inline-flex items-center gap-1"><Clock className="h-4 w-4"/>{post.readTime}</span><span>{post.author}</span></div><h1 className="text-3xl font-bold tracking-tight sm:text-5xl">{post.title}</h1><p className="text-lg leading-relaxed text-muted-foreground">{post.description}</p><img src={post.image} alt="" width={1200} height={630} fetchPriority="high" className="w-full rounded-2xl object-cover"/></header>
        <div className="mx-auto max-w-2xl space-y-7">{post.sections.map(s=><section key={s.heading} className="space-y-3"><h2 className="text-xl font-bold sm:text-2xl">{s.heading}</h2><p className="leading-8 text-foreground/90">{s.text}</p></section>)}
          {post.source&&<aside className="rounded-lg border p-4 text-sm text-muted-foreground"><strong>Source officielle :</strong> <a href="https://www.impots.gouv.fr/particulier/emploi-domicile" target="_blank" rel="noopener noreferrer" className="text-primary underline">Impôts.gouv.fr — emploi à domicile</a>. Vérifiez les règles applicables à votre situation.</aside>}
          <aside className="rounded-2xl border bg-primary/5 p-5"><h2 className="text-xl font-bold">Une aide adaptée à votre quotidien</h2><p className="mt-2 text-sm text-muted-foreground">Découvrez les prestations du package et choisissez votre composition, vos créneaux et votre budget.</p><Link to={'/packages/'+post.package} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">{post.cta}<ArrowRight className="h-4 w-4"/></Link><Link to="/services/zone/ile-de-france" className="mt-3 block text-sm font-medium text-primary underline">Nos services dans toute l’Île-de-France</Link></aside>
        </div>
      </article>
      <section><h2 className="mb-4 text-xl font-bold">{copy('À lire aussi','Read next')}</h2><div className="grid gap-3 sm:grid-cols-3">{related.map(p=><Link key={p.slug} to={'/blog/'+p.slug} className="overflow-hidden rounded-xl border bg-card hover:border-primary"><img src={p.image} alt="" width={1200} height={630} loading="lazy" className="aspect-[16/9] w-full object-cover"/><div className="p-4"><p className="text-xs text-muted-foreground">{p.category}</p><h3 className="mt-2 font-semibold">{p.title}</h3></div></Link>)}</div></section>
    </main><Footer/></>;
}
