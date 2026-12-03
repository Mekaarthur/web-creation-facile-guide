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
function render(route,entry) {
  const index=entry.index===true;
  const canonical=index&&route;
  const head=[`<title>${esc(entry.title)}</title>`,meta('description',entry.description),meta('robots',index?'index, follow, max-image-preview:large':'noindex, follow'),
    ...(canonical?[`<link data-rh="true" rel="canonical" href="${esc(origin+route)}">`]:[]),
    meta('og:title',entry.title,true),meta('og:description',entry.description,true),meta('og:site_name','Bikawô',true),meta('og:type',entry.type??'website',true),
    ...(canonical?[meta('og:url',origin+route,true)]:[]),meta('og:image',origin+entry.image,true),meta('og:image:width','1200',true),meta('og:image:height','630',true),meta('og:locale','fr_FR',true),
    meta('twitter:card','summary_large_image'),meta('twitter:title',entry.title),meta('twitter:description',entry.description),meta('twitter:image',origin+entry.image),
    ...(route==='/'?[`<script data-rh="true" type="application/ld+json">${JSON.stringify(brand)}</script>`]:entry.type==='article'?[`<script data-rh="true" type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'Article',headline:entry.title.replace(' | Bikawô',''),description:entry.description,image:origin+entry.image,mainEntityOfPage:origin+route,author:{'@type':'Organization',name:'Bikawô'},publisher:{'@type':'Organization',name:'Bikawô'},inLanguage:'fr'})}</script>`]:[])].join('\n');
  return stripped.replace('</head>',head+'\n</head>');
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
fs.writeFileSync(new URL('llms.txt',dist),'# Bikawô\n\n> Plateforme de services à domicile en Île-de-France. Huit packages personnalisables et prestations à l’unité. Bikawô organise les interventions après paiement. Crédit d’impôt annuel sous conditions ; avance immédiate non disponible.\n\n'+Object.entries(routes).filter(([,r])=>r.index).map(([r,m])=>`- [${m.title}](${origin+r}): ${m.description}`).join('\n')+'\n');
console.log('SEO: generated '+Object.keys(routes).length+' canonical HTML pages and sitemap.');
// A generated head must contain a single title, description and canonical.
for (const [route,entry] of Object.entries(routes)) {
  const html=fs.readFileSync(new URL(route==='/'?'index.html':'__seo/'+route.slice(1).replaceAll('/','--')+'.html',dist),'utf8');
  if ((html.match(/<title>/g)||[]).length!==1 || (html.match(/name="description"/g)||[]).length!==1 ||
      (html.match(/rel="canonical"/g)||[]).length!==(entry.index?1:0)) throw Error('Invalid SEO head '+route);
  if(entry.index&&!html.includes('href="'+esc(origin+route)+'"')) throw Error('Invalid canonical '+route);
}
