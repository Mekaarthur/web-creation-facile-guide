import fs from 'node:fs';
const routes = JSON.parse(fs.readFileSync(new URL('../src/utils/seoRoutes.json', import.meta.url),'utf8'));
const dist = new URL('../dist/', import.meta.url);
const esc = v => String(v).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const origin = 'https://bikawo.com';
const shell = fs.readFileSync(new URL('index.html',dist),'utf8');
// Remove only metadata we own. React Helmet recognises data-rh and updates it on navigation.
const stripped = shell.replace(/<title[^>]*>[\s\S]*?<\/title>/gi,'')
  .replace(/<meta\b(?=[^>]*\b(?:name|property)="(?:description|robots|og:[^"]+|twitter:[^"]+)")[^>]*>/gi,'')
  .replace(/<link\b(?=[^>]*\brel="canonical")[^>]*>/gi,'')
  .replace(/<script\b(?=[^>]*\bdata-rh="true")(?=[^>]*\btype="application\/ld\+json")[^>]*>[\s\S]*?<\/script>/gi,'');
const meta = (key,value,property=false)=>`<meta data-rh="true" ${property?'property':'name'}="${key}" content="${esc(value)}">`;
const brand = JSON.parse(fs.readFileSync(new URL('../src/utils/seoBrand.json',import.meta.url),'utf8'));
const articles = JSON.parse(fs.readFileSync(new URL('../src/data/blogArticles.json',import.meta.url),'utf8'));
const link = (route,label) => `<a href="${esc(route)}">${esc(label)}</a>`;
const packageRoutes = Object.keys(routes).filter(route=>route.startsWith('/packages/'));
const essentials = [['/packages','Les huit packages'],['/services','Services à l’unité'],['/services/zone/ile-de-france','Île-de-France'],['/credit-impot','Crédit d’impôt annuel'],['/blog','Magazine'],['/aide','Questions fréquentes'],['/contact','Contact']];
const summary = (route,entry) => {
  const article = articles.find(a=>route==='/blog/'+a.slug);
  const title = article?.title ?? entry.title.replace(/ \| Bikawô$/,'');
  const sections = article ? article.sections.map(s=>`<section><h2>${esc(s.heading)}</h2><p>${esc(s.text)}</p></section>`).join('') : '';
  const related = route==='/' || route==='/packages' ? packageRoutes.map(r=>[r,routes[r].title.replace(/ \| Bikawô$/,'')]) : route==='/blog' ? articles.map(a=>['/blog/'+a.slug,a.title]) : [];
  if(article && routes['/packages/'+article.package]) related.push(['/packages/'+article.package,article.cta]);
  return `<main lang="fr"><h1>${esc(title)}</h1><p>${esc(entry.description)}</p>${sections}<nav aria-label="Découvrir Bikawô"><ul>${[...related,...essentials].filter(([r])=>r!==route && routes[r]?.index).map(([r,label])=>`<li>${link(r,label)}</li>`).join('')}</ul></nav></main>`;
};
const webPage = (route,entry) => ({'@context':'https://schema.org','@type':'WebPage','@id':origin+route+'#webpage',url:origin+route,name:entry.title,description:entry.description,inLanguage:'fr',isPartOf:{'@type':'WebSite','@id':origin+'/#website',url:origin+'/'},publisher:{'@type':'Organization','@id':origin+'/#organization',name:'Bikawô'}});
function render(route,entry) {
  const index=entry.index===true;
  const canonical=index&&route;
  const head=[`<title>${esc(entry.title)}</title>`,meta('description',entry.description),meta('robots',index?'index, follow, max-image-preview:large':'noindex, follow'),
    ...(canonical?[`<link data-rh="true" rel="canonical" href="${esc(origin+route)}">`]:[]),
    meta('og:title',entry.title,true),meta('og:description',entry.description,true),meta('og:site_name','Bikawô',true),meta('og:type',entry.type??'website',true),
    ...(canonical?[meta('og:url',origin+route,true)]:[]),meta('og:image',origin+entry.image,true),meta('og:image:width','1200',true),meta('og:image:height','630',true),meta('og:locale','fr_FR',true),
    meta('twitter:card','summary_large_image'),meta('twitter:title',entry.title),meta('twitter:description',entry.description),meta('twitter:image',origin+entry.image),
    ...(route==='/'?[`<script data-rh="true" type="application/ld+json">${JSON.stringify(brand)}</script>`]:entry.type==='article'?[`<script data-rh="true" type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'Article',headline:entry.title.replace(' | Bikawô',''),description:entry.description,image:origin+entry.image,mainEntityOfPage:origin+route,author:{'@type':'Organization',name:'Bikawô'},publisher:{'@type':'Organization',name:'Bikawô'},inLanguage:'fr'})}</script>`]:[])].join('\n');
  const pageSchema = canonical && route!=='/' && entry.type!=='article' ? `<script data-rh="true" type="application/ld+json">${JSON.stringify(webPage(route,entry))}</script>` : '';
  const html = stripped.replace('</head>',head+'\n'+pageSchema+'\n</head>');
  if (!canonical) return html;
  const root = /<div\b[^>]*\bid=["']root["'][^>]*>\s*<\/div>/i;
  if (!root.test(html)) throw Error('Missing empty React root');
  return html.replace(root,()=>`<div id="root">${summary(route,entry)}</div>`);
}
fs.mkdirSync(new URL('__seo/',dist),{recursive:true});
for(const [route,entry] of Object.entries(routes)){
  if(!fs.existsSync(new URL(entry.image.slice(1),dist))) throw Error('Missing SEO image '+entry.image);
  fs.writeFileSync(new URL(route==='/'?'index.html':'__seo/'+route.slice(1).replaceAll('/','--')+'.html',dist),render(route,entry));
}
fs.writeFileSync(new URL('__seo/spa.html',dist),render('',{title:'Services à domicile | Bikawô',description:'Découvrez les offres et prestations Bikawô.',image:'/seo/hero.webp',index:true}));
fs.writeFileSync(new URL('__seo/private.html',dist),render('',{title:'Mon espace | Bikawô',description:'Espace personnel et réservation Bikawô.',image:'/seo/hero.webp',index:false}));
// Update the main sitemap using real canonical routes; keep separate existing blog/local sitemaps.
const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.entries(routes).filter(([route,r])=>r.index&&!route.startsWith('/services/')&&!route.startsWith('/blog/')).map(([r])=>`  <url><loc>${origin+r}</loc></url>`).join('\n')+'\n</urlset>\n';
fs.writeFileSync(new URL('sitemap.xml',dist),xml);
const localXml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.entries(routes).filter(([route,r])=>r.index&&route.startsWith('/services/')).map(([r])=>`  <url><loc>${origin+r}</loc></url>`).join('\n')+'\n</urlset>\n';
fs.writeFileSync(new URL('sitemap-local.xml',dist),localXml);
const blogXml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.entries(routes).filter(([route,r])=>r.index&&route.startsWith('/blog/')).map(([r])=>`  <url><loc>${origin+r}</loc></url>`).join('\n')+'\n</urlset>\n';
fs.writeFileSync(new URL('sitemap-blog.xml',dist),blogXml);
fs.writeFileSync(new URL('sitemap-index.xml',dist),'<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+['sitemap.xml','sitemap-blog.xml','sitemap-local.xml'].filter(p=>fs.existsSync(new URL(p,dist))).map(p=>`  <sitemap><loc>${origin}/${p}</loc></sitemap>`).join('\n')+'\n</sitemapindex>\n');
const llms = [
  '# Bikawô',
  '> Plateforme de mise en relation et d’organisation de services à domicile en Île-de-France. Huit packages personnalisables et prestations à l’unité.',
  '## Fonctionnement / How it works',
  'Bikawô intervient comme mandataire et recherche des professionnels indépendants adaptés aux besoins. Le client choisit ses prestations et créneaux ; l’affectation intervient après paiement, selon les conditions de réservation. Aucun intervenant unique ni disponibilité immédiate ne sont garantis.',
  'Le prix total est présenté avant paiement. Le crédit d’impôt annuel est une estimation sous conditions pour les dépenses éligibles ; aucune avance immédiate actuellement.',
  'Bikawô helps families arrange home services in the Paris region, through customizable packages or individual bookings. Provider assignment follows payment, subject to booking terms. Annual tax relief is conditional; immediate advance is not currently available.',
  'Contact : contact@bikawo.com — +33 6 09 08 53 90.',
  '## Packages',
  ...packageRoutes.map(r=>`- [${routes[r].title}](${origin+r}): ${routes[r].description}`),
  '## Services, zones, magazine et informations',
  ...Object.entries(routes).filter(([r,m])=>m.index&&!packageRoutes.includes(r)).map(([r,m])=>`- [${m.title}](${origin+r}): ${m.description}`)
].join('\n\n')+'\n';
fs.writeFileSync(new URL('llms.txt',dist),llms);
console.log('SEO: generated '+Object.keys(routes).length+' canonical HTML pages and sitemap.');
// A generated head must contain a single title, description and canonical.
for (const [route,entry] of Object.entries(routes)) {
  const html=fs.readFileSync(new URL(route==='/'?'index.html':'__seo/'+route.slice(1).replaceAll('/','--')+'.html',dist),'utf8');
  if ((html.match(/<title>/g)||[]).length!==1 || (html.match(/name="description"/g)||[]).length!==1 ||
      (html.match(/rel="canonical"/g)||[]).length!==(entry.index?1:0)) throw Error('Invalid SEO head '+route);
  if(entry.index&&!html.includes('href="'+esc(origin+route)+'"')) throw Error('Invalid canonical '+route);
}
