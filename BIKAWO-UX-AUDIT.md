# UX01 — Inventaire et décisions de consolidation

Base fonctionnelle : migrations 1–30 et PR 18. Aucun changement SQL, paiement ou rôle.

## Navigation administrateur
Les 44 entrées historiques de navigation sont conservées et classées dans huit univers rabattables. Les alias d'URL historiques restent valides (dashboard, prestataires, candidatures, paiements, factures, alertes, rapports, paramètres, sécurité, pricing). Les garde-routes restent en place ; la visibilité des paiements, factures et tarifs est alignée sur la restriction AO existante. Les liens retour au site pointent vers bikawo.com au lieu de la racine admin. Aucun écran n'est supprimé.

## Inventaire des sujets à consolider
- Réservations : réservations unitaires, programmes, missions, affectation et demandes séparés ; conserver les états métier, proposer un point d'entrée opérationnel commun.
- Finance : tableau consolidé, paiements, anciennes factures et nouveaux registres SAP/mandat/remboursements coexistent. Réorganiser les vues avant de supprimer tout composant.
- Prestataires : liste, candidatures, profil, planning et dossier SAP séparés ; rapprocher les écrans sans modifier les permissions. Côté prestataire composants compétences/zones anciens et packages coexistent. Unifier la présentation sans fusionner arbitrairement les données.
- Client : réservations unitaires et packages affichées dans la même rubrique mais listes distinctes ; agenda déjà commun. Regrouper documents et paiements sans exposer les brouillons fiscaux internes.
- Public : vérifier les 66 déclarations de routes, les pages historiques de service, les alias et le parcours de réservation. Garder la navigation packages/unité.
- Illustrations : inventaire des médias existants, remplacer progressivement par des photographies documentaires naturelles, inclusives, non mises en scène, avec droits d'utilisation vérifiés. Les visuels ne doivent pas présenter des modèles comme des prestataires authentifiés. Prévoir AVIF/WebP, dimensions adaptées et textes alternatifs utiles.
- Tests : vérifier chaque rôle (admin, AO, comptable, support, modérateur), mobile/desktop, liens directs et retours, réservations, paiement, historique, documents, permissions et absence de régression avant suppression de code.

## Hors périmètre de UX01
Pas de suppression de routes ni de composants métier, pas de changement de contenu fiscal, pas de nouveau visuel dans ce lot. Refonte des écrans et photographie dans les lots suivants.
