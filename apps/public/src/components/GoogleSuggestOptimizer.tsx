import { Helmet } from 'react-helmet-async';

const GoogleSuggestOptimizer = () => {
  return (
    <Helmet>
      {/* Schema.org WebSite avec SearchAction pour Google Sitelinks Search */}
      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          "name": "Bikawo",
          "url": "https://bikawo.com",
          "potentialAction": {
            "@type": "SearchAction",
            "target": {
              "@type": "EntryPoint",
              "urlTemplate": "https://bikawo.com/services?q={search_term_string}"
            },
            "query-input": "required name=search_term_string"
          }
        })}
      </script>

      {/* FAQ Schema pour les rich snippets Google */}
      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": [
            {
              "@type": "Question",
              "name": "Combien coûte un assistant personnel à domicile ?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Les tarifs dépendent des prestations et du volume choisi. Le montant total est affiché avant paiement, hors avantage fiscal annuel éventuel."
              }
            },
            {
              "@type": "Question",
              "name": "Quels services propose Bikawo ?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Bikawô propose huit packages personnalisables et des prestations à l’unité."
              }
            },
            {
              "@type": "Question",
              "name": "Comment réserver un service d'assistant personnel ?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Choisissez et personnalisez votre package, validez les créneaux et le montant, puis réglez en ligne lorsque la réservation est disponible. Bikawô organise et confirme ensuite les interventions."
              }
            },
            {
              "@type": "Question",
              "name": "Bikawo intervient-il sur Paris et l'Île-de-France ?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Bikawô intervient en Île-de-France selon les secteurs et les disponibilités des intervenants."
              }
            }
          ]
        })}
      </script>

      {/* HowTo Schema */}
      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "HowTo",
          "name": "Comment réserver un assistant personnel avec Bikawo",
          "description": "Choisir et personnaliser ses prestations à domicile",
          "totalTime": "PT5M",
          "step": [
            {
              "@type": "HowToStep",
              "name": "Choisir votre service",
              "text": "Découvrez les huit packages ou choisissez une prestation à l’unité."
            },
            {
              "@type": "HowToStep",
              "name": "Définir vos besoins",
              "text": "Précisez vos créneaux, fréquence et besoins spécifiques pour un service personnalisé"
            },
            {
              "@type": "HowToStep",
              "name": "Confirmer et payer",
              "text": "Vérifiez le prix total et les conditions. Lorsque la réservation est disponible, payez en ligne puis suivez la confirmation du planning."
            }
          ]
        })}
      </script>

      {/* Préconnexions pour améliorer la vitesse */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://www.gstatic.com" />
      
      {/* Prefetch des pages importantes */}
      <link rel="prefetch" href="/services" />
      <link rel="prefetch" href="/contact" />
    </Helmet>
  );
};

export default GoogleSuggestOptimizer;
