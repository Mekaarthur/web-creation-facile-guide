# UX08 — recherche d'adresse et recette
## Recherche
- Saisir au moins trois caractères, puis sélectionner une suggestion IGN (Géoplateforme).
- Packages et services à l'unité : adresse complète et code postal renseignés ; modifier l'adresse invalide le code postal et, pour les packages, le devis.
- Paiement individuel : suggestion d'adresse complète ; paiement invité : rue, code postal, ville.
- Si la recherche est indisponible, compléter manuellement. Aucun contrôle de couverture prestataire supplémentaire.
- La requête envoie le texte saisi à l'IGN, sans identifiant client ni coordonnées de paiement. Vérifier la notice de confidentialité avant ouverture commerciale.
## Recette à effectuer en préproduction
- FR/EN, clavier (flèches, Entrée, Échap), mobile, sélection, correction, adresse absente, API indisponible et changement de saisie rapide.
- Réserver un package avec adresse choisie, modifier le code postal et vérifier le devis ; tester sans prestataire disponible.
- Réserver à l'unité et contrôler l'adresse du panier puis celle du suivi.
- Vérifier les comptes client et prestataire, les documents et la navigation admin.
- En environnement de test : paiement confirmé, affectation, refus, expiration, notification et remboursement ; vérifier l'idempotence, aucun encaissement ni versement réel de recette.
- Vérifier le domaine de production, les liens légaux, les traductions résiduelles, les journaux et les contrôles Netlify si cet hébergeur reste utilisé.

## Complément audit final
- Suppression du widget de feedback non relié à un service et du composant d'alerte administrative monté sur le site public (abonnement aux demandes et demande automatique d'autorisation navigateur). Les notifications métier serveur ne sont pas modifiées.
- Les anciennes routes publiques /admin et /modern-admin redirigent vers admin.bikawo.com ; les accès refusés admin renvoient vers les espaces du site public. Les sessions restent contrôlées par chaque application ; aucun jeton transmis entre domaines.
- Panier et écrans de paiement / erreur 404 : traduction des éléments essentiels, dates et montants localisés ; panier mobile sans défilement imbriqué.
- Terracotta principale harmonisée et assombrie pour le contraste des boutons dans les deux applications.
- Ne pas supprimer les routes historiques de paiement Stripe, les composants importés par les routes ou les migrations historiques simplement parce qu'ils semblent anciens.
- Restent à contrôler sur le dépôt complet : traductions détaillées (services, formulaires historiques, erreurs serveur et documents), liens dynamiques, visuels à toutes les tailles ; mesure Lighthouse sur les domaines déployés.
- Les tests Stripe en mode test doivent être séparés des encaissements réels. Vérifier les rapprochements financiers et les permissions RLS avant lancement. Un build réussi n'est pas un test de paiement.
