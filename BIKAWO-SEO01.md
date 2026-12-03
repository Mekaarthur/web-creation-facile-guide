# SEO01 — Identité et métadonnées de recherche
- 32 pages publiques à métadonnées dédiées dans le HTML initial, dont les huit packages.
- Vercel distribue le même shell React avec l'en-tête adapté à la route ; aucun contenu spécifique aux robots. Ce n'est pas un rendu serveur complet.
- Photos sociales 1200×630 issues du lot UX06 ; favicon 192×192 dérivé du logo existant.
- Organisation et WebSite JSON-LD sans avis, notes, disponibilité ni prix non vérifiés.
- Sitemap principal et index générés depuis le catalogue de routes ; fichiers blog et local existants conservés pour audit ultérieur.
- Les anciennes pages privées et le back-office portent noindex. Le référencement n'est pas un contrôle d'accès.
- Aucun changement des traitements de paiement, du calendrier ni des données métier.
## Recette après déploiement
1. Inspecter le HTML initial de /, /packages/parent-solo, /information-consommateurs et /espace-personnel. Chaque page publique doit avoir un titre et une description uniques, une seule canonique et une image accessible ; l'espace privé doit être noindex.
2. Vérifier /sitemap-index.xml, /sitemap.xml, /robots.txt, /seo/favicon-192.png et /llms.txt.
3. Google Search Console puis Bing Webmaster Tools : inspection URL et test en direct ; soumettre le sitemap et demander l'indexation des pages principales.
4. Vérifier que www.bikawo.com redirige vers bikawo.com et ne sert pas le back-office. Vérifier sur Vercel les domaines de chaque projet.
5. Mesurer impressions, clics, CTR et requêtes (sans inventer de chiffres), puis Lighthouse mobile.
## SEO02
Auditer chaque URL locale, les articles historiques et les sous-services : contenu utile, disponibilité réelle, métadonnées dédiées et liens internes. Ne pas générer artificiellement des pages par ville sans contenu distinct ; ne pas garantir une position ni une vignette dans les résultats. Les langues demeurent une préférence sur la même URL ; aucune balise hreflang anglaise fictive.

## Correctif accès aux ressources statiques
- Le fallback de navigation PWA exclut les fichiers (.xml, .txt, .png, .webp, etc.) et les répertoires de ressources. Les fichiers ne doivent jamais être servis par la route React 404.
- Vercel utilise le build complet (Vite + génération SEO) et la réécriture SPA générique ignore les chemins comportant une extension.
- Après déploiement, contrôler depuis une fenêtre privée et avec Invoke-WebRequest (sans service worker). En cas de cache historique, fermer les onglets Bikawô et rouvrir après activation du nouveau service worker.
