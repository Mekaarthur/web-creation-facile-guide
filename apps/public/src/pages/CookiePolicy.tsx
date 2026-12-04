import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

const CookiePolicy = () => {
  const openCookieSettings = () => {
    window.dispatchEvent(new CustomEvent('openCookieSettings'));
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Link to="/" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="w-4 h-4" />
          Retour à l'accueil
        </Link>

        <h1 className="text-4xl font-bold mb-4">Politique de Cookies</h1>
        <p className="text-muted-foreground mb-8">Dernière mise à jour : 4 décembre 2026</p>

        <div className="space-y-8">
          <Card className="p-6">
            <h2 className="text-2xl font-semibold mb-4">Qu'est-ce qu'un cookie ?</h2>
            <p className="text-muted-foreground leading-relaxed">
              Un cookie est un petit fichier texte déposé sur votre ordinateur, tablette ou smartphone lors de votre visite sur notre site. 
              Il permet de mémoriser des informations relatives à votre navigation et d'améliorer votre expérience utilisateur.
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-semibold mb-4">Types de cookies utilisés</h2>
            
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-medium mb-2 text-primary">1. Cookies strictement nécessaires</h3>
                <p className="text-muted-foreground mb-2">
                  Ces cookies sont indispensables au fonctionnement du site et ne peuvent pas être désactivés.
                </p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-4">
                  <li>Cookies de session et d'authentification</li>
                  <li>Cookies de sécurité</li>
                  <li>Cookies de préférences de consentement</li>
                </ul>
              </div>

              <div>
                <h3 className="text-xl font-medium mb-2 text-primary">2. Cookies analytiques</h3>
                <p className="text-muted-foreground mb-2">
                  Ces cookies nous permettent de mesurer l'audience et d'améliorer les performances du site. Ils ne sont déposés qu'avec votre consentement.
                </p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-4">
                  <li>Google Analytics 4 (Google) : pages publiques consultées, informations techniques et identifiants pseudonymes</li>
                </ul>
                <p className="text-sm text-muted-foreground mt-2">
                  Lorsque la mesure des ventes est activée, avec votre accord Analytics, un identifiant de mesure pseudonyme et un repère de réservation sont utilisables dans ce navigateur pendant 180 jours au maximum et purgés lors d’une prochaine visite (maximum 10 réservations). Pour les réservations individuelles, un repère local signé par le serveur peut aussi relier la session Stripe à la mesure ; il est supprimé au retrait du consentement et utilisable jusqu’à 180 jours. Au retour sur le site, Bikawô peut transmettre à Google les montants des paiements ou remboursements confirmés, la devise, le package et une référence de transaction aléatoire. Le repère local est supprimé au retrait de votre accord. Aucun nom, adresse, identifiant de réservation ou numéro bancaire n’est envoyé à Google.
                  Cookies _ga et _ga_* : durée configurée de 180 jours, sans prolongation automatique. Les données individuelles et événements sont conservés selon le réglage de la propriété GA4 (2 ou 14 mois pour une propriété standard) ; les rapports agrégés suivent un régime distinct.
                </p>
              </div>

              <div>
                <h3 className="text-xl font-medium mb-2 text-primary">3. Analyse des interactions — Microsoft Clarity</h3>
                <p className="text-muted-foreground mb-2">
                  Lorsque cet outil est activé, il nécessite votre consentement distinct. Il permet d’étudier les clics, le défilement et la navigation au moyen de cartes thermiques et de reconstitutions masquées de sessions sur les catalogues, le magazine et la présentation régionale.
                  Les configurateurs, formulaires de réservation, paiements, espaces personnels et pages avec paramètres d’URL ne font pas partie du périmètre prévu. Aucun identifiant client n’est transmis volontairement.
                </p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-4">
                  <li>Cookies _clck et _clsk : identifiant pseudonyme et regroupement des visites ; des cookies Microsoft peuvent également être utilisés selon le navigateur et les paramètres du service.</li>
                  <li>Enregistrements : 30 jours en principe ; sessions sélectionnées, étiquetées ou favorites et données de clics/cartes thermiques jusqu’à 9 mois selon Microsoft.</li>
                </ul>
                <p className="text-sm text-muted-foreground mt-2">Pour connaître les traceurs et les durées propres au service : <a href="https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-cookies" target="_blank" rel="noopener noreferrer" className="text-primary underline">Cookies Clarity</a> et <a href="https://learn.microsoft.com/en-gb/clarity/data-retention" target="_blank" rel="noopener noreferrer" className="text-primary underline">Conservation des données Clarity</a>.</p>
              </div>
              <div>
                <h3 className="text-xl font-medium mb-2 text-primary">4. Cookies marketing</h3>
                <p className="text-muted-foreground mb-2">
                  Ces cookies sont utilisés pour vous proposer des publicités pertinentes. Aucun outil marketing n'est actuellement actif sur ce site.
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-semibold mb-4">Gestion de vos préférences</h2>
            <p className="text-muted-foreground mb-4">
              Vous pouvez refuser ou retirer séparément votre accord pour Google Analytics et Microsoft Clarity, sans empêcher vos réservations. Le retrait agit pour l’avenir et ne supprime pas automatiquement les statistiques déjà collectées. Aucun compte n’est nécessaire pour modifier vos choix.
            </p>
            <Button onClick={openCookieSettings} variant="default">
              Gérer mes cookies
            </Button>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-semibold mb-4">Durée de conservation du consentement</h2>
            <p className="text-muted-foreground">
              Votre acceptation ou votre refus est conservé dans ce navigateur pendant 6 mois.
              Au-delà de cette période, nous vous demanderons à nouveau votre consentement.
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-semibold mb-4">Vos droits</h2>
            <p className="text-muted-foreground leading-relaxed">
              Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation du traitement, 
              d'opposition et de portabilité de vos données. Pour exercer ces droits, contactez contact@bikawo.com ou consultez notre page{' '}
              <Link to="/espace-personnel" className="text-primary hover:underline">
                Gestion RGPD
              </Link>.
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-semibold mb-4">Comment supprimer les cookies ?</h2>
            <p className="text-muted-foreground mb-4">
              Vous pouvez configurer votre navigateur pour refuser les cookies ou supprimer ceux déjà enregistrés :
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-4">
              <li>
                <strong>Chrome :</strong> Paramètres → Confidentialité et sécurité → Cookies
              </li>
              <li>
                <strong>Firefox :</strong> Options → Vie privée et sécurité → Cookies
              </li>
              <li>
                <strong>Safari :</strong> Préférences → Confidentialité → Cookies
              </li>
              <li>
                <strong>Edge :</strong> Paramètres → Cookies et autorisations de site
              </li>
            </ul>
            <p className="text-sm text-muted-foreground mt-4">
              Note : Le refus des traceurs facultatifs n’empêche pas de réserver. Bloquer les cookies strictement nécessaires dans votre navigateur peut en revanche affecter le fonctionnement du site.
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="text-2xl font-semibold mb-4">Prestataires et protection des données</h2>
            <p className="text-muted-foreground">
              Les données de mesure sont traitées par Google et, si activé, Microsoft. Consultez leur politique de confidentialité :
              {' '}<a href="https://policies.google.com/privacy?hl=fr" target="_blank" rel="noopener noreferrer" className="text-primary underline">Google</a>{' '} et {' '}
              <a href="https://privacy.microsoft.com/fr-fr/privacystatement" target="_blank" rel="noopener noreferrer" className="text-primary underline">Microsoft</a>.
              Pour les destinataires, les transferts et vos droits, consultez aussi notre <Link to="/politique-confidentialite" className="text-primary underline">politique de confidentialité</Link>.
            </p>
          </Card>
          <Card className="p-6 bg-muted">
            <h2 className="text-2xl font-semibold mb-4">Contact</h2>
            <p className="text-muted-foreground">
              Pour toute question concernant notre politique de cookies, contactez-nous à :{' '}
              <a href="mailto:contact@bikawo.com" className="text-primary hover:underline">
                contact@bikawo.com
              </a>
            </p>
          </Card>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default CookiePolicy;