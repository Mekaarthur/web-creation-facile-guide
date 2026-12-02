# Bikawô — base de reprise

Ce ZIP contient le dépôt d'origine, le catalogue des huit packages et le parcours de devis et de demande de réservation groupée. Il est destiné à un environnement de test Supabase isolé.

- Catalogue public : /packages
- Suivi des demandes : /espace-personnel
- Migrations : appliquer les dix fichiers 20261201 dans l’ordre après les migrations existantes.
- Backoffice : Réservations → Gérer les programmes Bikawô. Les disponibilités qualifiées sont à renseigner dans family_package_provider_slots pour chaque service et code postal.
- Affectation : choisir un profil ou laisser le serveur le sélectionner depuis le backoffice. L’intervenant accepte ou refuse depuis son espace. L’affectation autonome est possible pour les services activés avec auto_dispatch. La planification toutes les cinq minutes est installée si pg_cron est disponible. Les propositions apparaissent dans l’espace intervenant.
- Paiement : déployer family-program-payment, create-payment et stripe-webhook sur le projet de test et vérifier checkout.session.completed. Configurer FAMILY_PROGRAM_PUBLIC_URL avec l’URL de préproduction et Stripe test.
- Les tarifs de référence doivent être confirmés. Les services de package sont désactivés dans la migration. Les activer uniquement après validation dans l'environnement de test. L'initiation numérique demande aussi un tarif.
- Installer avec pnpm install --frozen-lockfile, puis compiler avec pnpm build.
- Conserver les variables d'environnement propres à l'environnement de test en dehors du ZIP.

Cette base ne réalise aucun encaissement de package. L'affectation, le paiement Stripe, les changements après réservation et l'attestation annuelle restent à intégrer avant la recette commerciale. Les réservations individuelles utilisent les parcours existants.

## Reports et remplacements

Pour un programme confirmé, la cliente peut demander un report sur une visite. L'équipe recueille l'accord de l'intervenant, puis propose un créneau. Après un signalement associé à une visite, l'équipe peut proposer un remplaçant compatible déjà d'accord. La cliente accepte ou refuse depuis son espace. Le prix reste celui du programme, et le planning change uniquement après son accord et une nouvelle vérification des disponibilités. Le remplaçant ouvre une conversation propre à son affectation.

La recette doit couvrir une proposition devenue indisponible, le refus par la cliente et le changement de messagerie après remplacement. L’édition fiscale et les notifications sortantes sont présentées ci-dessous.

## Échanges et remboursements de test

- Échanges : renseigner `family_package_services.fiscal_treatment` après validation du périmètre SAP. Le backoffice propose un autre service au même créneau après accord de l'intervenant. Le système vérifie disponibilité, durée inchangée, tarif client, rémunération et traitement fiscal. Un échange accepté par programme. Le rendez-vous initial reste en place jusqu'à l'accord du client.
- Remboursements : déployer aussi `family-package-test-refund` en préproduction. Activer les événements Stripe test `refund.created`, `refund.updated` et `refund.failed` sur le webhook. Le backoffice déclenche explicitement le remboursement à partir d'une demande d'annulation. Le montant serveur couvre la visite future sélectionnée ou les visites futures restantes du programme, après remise. Le planning est actualisé quand Stripe confirme le remboursement. Les demandes hors de ce périmètre restent à traiter avec l'équipe.
- À vérifier en recette : une proposition qui expire, un deuxième échange refusé, un remboursement partiel qui laisse les autres visites en place, une relance Stripe et les contrôles d'accès client/intervenant/admin.


## Notifications et attestation des packages

- Pour la recette e-mail, déployer `family-package-email` en préproduction. Renseigner `RESEND_API_KEY`, `FAMILY_PACKAGE_EMAIL_FROM`, `FAMILY_PACKAGE_EMAIL_WORKER_SECRET`, `FAMILY_PACKAGE_EMAIL_MODE=test` et `FAMILY_PACKAGE_EMAIL_TEST_RECIPIENT` avec une adresse de recette autorisée. La tâche de préproduction appelle la fonction en POST avec son authentification Supabase et l’en-tête `x-worker-secret`. La tâche n’est pas installée automatiquement. Aucun e-mail n’est adressé aux clients ou aux intervenants par cette fonction.
- Vérifier un événement par type, la relance de l’appel et l’absence de doublon après relance. La file limite les tentatives et conserve le statut final.
- Déployer `family-package-annual-pdf`. Dans le backoffice, clôturer une visite terminée avec le nom et le matricule de l’intervenant, le bénéficiaire, la durée et le montant net éligible vérifié. Les visites annulées sont exclues. Une ligne SAP de test exige aussi le paramétrage du service. Émettre le document depuis le dossier client et télécharger le PDF dans l’onglet Attestations.
- Le PDF porte un marquage test et couvre uniquement les packages. Avant une édition réelle, valider l’identité de l’organisme, les dépenses et aides, les cas entre deux années, les éventuelles rectifications et le rapprochement avec les prestations à l’unité.


## Activation isolée de l’interface

Le catalogue public reste visible. Le formulaire de test et les écrans de suivi des packages sont masqués par défaut. Pour effectuer la recette hébergée, définir VITE_FAMILY_PROGRAMS_TEST_ENABLED=true dans les environnements de déploiement de test des applications publique et admin. Les deux applications doivent utiliser le projet Supabase de test.

Ne pas positionner cette variable en production. Ce réglage frontend ne remplace pas les autorisations serveur. Les migrations, les Edge Functions et les réglages Stripe et e-mail ne sont pas déployés automatiquement par ce correctif. Les fonctions de paiement, de remboursement, d’e-mail et de PDF conservent leurs restrictions de test.

## Correctifs suite à la revue de la pull request 2

Appliquer la migration 20261201000011 après les dix migrations initiales. Elle protège les créneaux entre packages et réservations à l’unité et planifie la clôture des affectations échues. Les programmes sans session de paiement demandée libèrent leurs visites après la fenêtre de création du règlement. Pour une session existante, activer aussi l’événement Stripe test checkout.session.expired. Une demande de création de session sans résultat vérifiable doit être rapprochée dans Stripe avant libération.

Un remboursement ancien dont la référence n’a pas été enregistrée est recherché par les métadonnées du paiement Stripe. Si aucune correspondance n’est retrouvée après expiration de la fenêtre d’idempotence, vérifier le dossier manuellement avant toute nouvelle opération.
