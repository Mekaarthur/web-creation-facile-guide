import seoRoutes from "@/utils/seoRoutes.json";
import seoBrand from "@/utils/seoBrand.json";
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';

interface SEOOptimizationProps {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  url?: string;
  type?: string;
  noIndex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  structuredData?: object;
}

const SEOOptimization = ({
  title = "Services à domicile | Bikawô",
  description = "Packages familiaux et prestations à domicile à la carte en Île-de-France.",
  keywords = "charge mentale, assistance familiale, garde enfants, préparation culinaire, batch cooking, services à domicile, délégation tâches, conciergerie familiale, Paris, France",
  image = "/seo/hero.webp",
  url,
  type = "website",
  noIndex = false,
  publishedTime,
  modifiedTime,
  author = "Bikawô",
  structuredData,
}: SEOOptimizationProps) => {
  const location = useLocation();
  const route=location.pathname.replace(/\/$/,"")||"/";
  const entry=(seoRoutes as Record<string,{title:string;description:string;image:string;index:boolean;type?:string}>)[route];
  const fullTitle = entry?.title ?? (/bikaw[oô]/i.test(title) ? title : `${title} | Bikawô`);
  const pageDescription=entry?.description ?? description;
  const pageImage=entry?.image ?? image;
  const pageStructuredData=route==="/" ? seoBrand : structuredData;
  const canonicalUrl = entry ? `https://bikawo.com${route}` : url
    ? (url.startsWith("http") ? url : `https://bikawo.com${url}`)
    : `https://bikawo.com${location.pathname}`;
  const fullImageUrl = pageImage.startsWith("http") ? pageImage : `https://bikawo.com${pageImage}`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={pageDescription} />
      <meta name="author" content={author} />
      <meta name="robots" content={noIndex ? "noindex, nofollow" : "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"} />
      <meta name="language" content="French" />
      <meta name="application-name" content="Bikawô" />

      {/* Balises géographiques — SEO local */}
      <meta name="geo.region" content="FR-75" />
      <meta name="geo.placename" content="Paris" />
      <meta name="geo.position" content="48.8566;2.3522" />
      <meta name="ICBM" content="48.8566, 2.3522" />

      {/* Open Graph */}
      <meta property="og:type" content={entry?.type??type} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={pageDescription} />
      <meta property="og:image" content={fullImageUrl} />
      {pageImage.startsWith("/seo/")&&<meta property="og:image:width" content="1200" />}
      {pageImage.startsWith("/seo/")&&<meta property="og:image:height" content="630" />}
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:site_name" content="Bikawô" />
      <meta property="og:locale" content="fr_FR" />

      {/* Twitter Cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={pageDescription} />
      <meta name="twitter:image" content={fullImageUrl} />

      {/* Article meta */}
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}
      {type === "article" && <meta property="article:author" content={author} />}

      {/* Canonical + hreflang */}
      {!noIndex&&<link rel="canonical" href={canonicalUrl} />}

      {/* Structured data JSON-LD */}
      {pageStructuredData && (
        <script type="application/ld+json">
          {JSON.stringify(pageStructuredData)}
        </script>
      )}
    </Helmet>
  );
};

export default SEOOptimization;
