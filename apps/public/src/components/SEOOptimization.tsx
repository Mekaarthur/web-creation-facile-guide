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
  title = "Bikawo - La charge mentale en moins, la sérénité en plus",
  description = "Services d'assistance familiale combinés avec un seul prestataire de confiance. Préparation culinaire / batch cooking, garde d'enfants, aide administrative. Réactivité et flexibilité garanties.",
  keywords = "charge mentale, assistance familiale, garde enfants, préparation culinaire, batch cooking, services à domicile, délégation tâches, conciergerie familiale, Paris, France",
  image = "/images/bikawo-hero.png",
  url,
  type = "website",
  noIndex = false,
  publishedTime,
  modifiedTime,
  author = "Bikawo",
  structuredData,
}: SEOOptimizationProps) => {
  const location = useLocation();
  const fullTitle = title.includes("Bikawo") ? title : `${title} | Bikawo`;
  const canonicalUrl = url
    ? (url.startsWith("http") ? url : `https://bikawo.com${url}`)
    : `https://bikawo.com${location.pathname}`;
  const fullImageUrl = image.startsWith("http") ? image : `https://bikawo.com${image}`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <meta name="author" content={author} />
      <meta name="robots" content={noIndex ? "noindex, nofollow" : "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"} />
      <meta name="language" content="French" />
      <meta name="application-name" content="Bikawo" />

      {/* Balises géographiques — SEO local */}
      <meta name="geo.region" content="FR-75" />
      <meta name="geo.placename" content="Paris" />
      <meta name="geo.position" content="48.8566;2.3522" />
      <meta name="ICBM" content="48.8566, 2.3522" />

      {/* Open Graph */}
      <meta property="og:type" content={type} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={fullImageUrl} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:site_name" content="Bikawo" />
      <meta property="og:locale" content="fr_FR" />

      {/* Twitter Cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={fullImageUrl} />

      {/* Article meta */}
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}
      {type === "article" && <meta property="article:author" content={author} />}

      {/* Canonical + hreflang */}
      <link rel="canonical" href={canonicalUrl} />
      <link rel="alternate" hrefLang="fr" href={canonicalUrl} />
      <link rel="alternate" hrefLang="x-default" href={canonicalUrl} />

      {/* Structured data JSON-LD */}
      {structuredData && (
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      )}
    </Helmet>
  );
};

export default SEOOptimization;
