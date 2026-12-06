BEGIN;
-- Governance catalogue, not deletion rules. Draft recommendations are distinct
-- from existing operational jobs; no new purge or cron is introduced.
CREATE TABLE public.bikawo_retention_rules (
 code text PRIMARY KEY,
 data_category text NOT NULL,
 purpose text NOT NULL,
 trigger_point text NOT NULL,
 target_period text NOT NULL,
 qualification text NOT NULL CHECK(qualification IN ('legal_reference','recommendation','internal_proposal','existing_configuration','verify_external')),
 handling text NOT NULL,
 source_reference text NOT NULL
);
ALTER TABLE public.bikawo_retention_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_retention_rules FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO public.bikawo_retention_rules VALUES
 ('accounts','Comptes clients et prestataires','Gestion de la relation','Dernière activité pertinente, fin de relation','2 ans d’inactivité : revue','recommendation','Vérifier opérations, prévenir le titulaire et préparer l’effacement ; aucune suppression automatique.','CNIL — référentiel gestion commerciale ; à adapter aux prestataires'),
 ('applications','Candidatures non retenues','Examen et suivi','Fin de l’examen','3 mois : revue','internal_proposal','Pas de vivier par défaut. Retirer les documents inutiles après vérification ; vivier séparé uniquement si justifié et transparent.','CNIL — guide recrutement, repère adapté aux indépendants'),
 ('provider_documents','Pièces professionnelles et identité','Vérification et obligations applicables','Vérification terminée ou fin de relation','Au strict besoin ; revue annuelle','internal_proposal','Distinguer preuve de vérification et copie du document ; pièces devenues inutiles à retirer après revue des obligations.','Minimisation ; modèle NOVA à clarifier'),
 ('contracts','Réservations, programmes et contrats','Exécution et preuve','Fin de relation / prestation','5 ans ; 10 ans pour contrat électronique consommateur ≥ 120 € si applicable','legal_reference','Archiver uniquement les éléments nécessaires ; exclure les notes, adresses et photos superflues ; aucun effacement automatique.','Service Public Entreprendre F10029'),
 ('accounting','Factures et justificatifs comptables','Comptabilité','Clôture de l’exercice','10 ans pour pièces soumises à cette obligation','legal_reference','Préserver intégrité et accès restreint ; confirmer régime et pièce concernée.','Service Public Entreprendre F10029'),
 ('tax','Attestations et justificatifs fiscaux','Contrôle fiscal et SAP','Dernière opération ou établissement du document','6 ans pour documents fiscaux visés ; autre délai si applicable','legal_reference','Appliquer le délai pertinent le plus protecteur des obligations ; vérifier SAP/NOVA et comptabilité.','Service Public Entreprendre F10029'),
 ('finance','Paiements, remboursements et rémunérations','Rapprochement et preuve','Clôture du dossier / exercice','Selon qualification comptable, fiscale ou contractuelle','internal_proposal','Ne pas purger avant rapprochement, fin des litiges et validation de l’archivage.','Service Public Entreprendre F10029'),
 ('marketing','Prospection','Information commerciale','Dernier contact pertinent du prospect ou fin de relation client','3 ans','recommendation','Respecter opposition et retrait ; conserver uniquement une liste d’opposition minimale si nécessaire.','CNIL — référentiel gestion commerciale'),
 ('messages','Messages, photos et notifications','Exécution, assistance et preuve','Clôture de prestation ou demande','12 mois : revue','internal_proposal','Distinguer communications nécessaires à la preuve et contenus courants ; aucune purge automatique.','Choix interne à valider'),
 ('consents','Consentements et retraits','Preuve des choix','Retrait ou remplacement du choix','Durée de la finalité puis preuve nécessaire','internal_proposal','Documenter version et dates ; ne pas confondre durée du choix de cookies et preuve.','CNIL — recommandation cookies'),
 ('cookie_choices','Choix de cookies','Respect des préférences','Dernier choix','6 mois : renouvellement','recommendation','Vérifier le fonctionnement réel de la bannière ; aucune exemption analytics supposée.','CNIL — recommandation cookies'),
 ('analytics','Google Analytics et Microsoft Clarity','Mesure d’audience et interactions','Collecte','À vérifier dans chaque console','verify_external','Paramétrer la durée minimale utile, contrôler consentement et exclusions des parcours sensibles.','Configuration fournisseur non confirmée'),
 ('security_logs','Journaux techniques et sécurité','Détection et analyse des incidents','Événement','6 à 12 mois : repère','recommendation','Justifier toute prolongation pour incident, preuve ou obligation.','CNIL — recommandation journalisation'),
 ('admin_logs','Journaux administratifs','Traçabilité','Création de l’événement','2 ans (tâche existante)','existing_configuration','Vérifier la justification du délai et le succès effectif de la tâche.','cleanup-admin-logs-2yr'),
 ('alerts','Alertes résolues','Suivi technique','Résolution','30 jours (tâche existante)','existing_configuration','Vérifier les exécutions ; préserver les preuves d’incidents si nécessaire.','cleanup-old-alerts'),
 ('rights','Demandes RGPD et preuve minimale','Traitement et preuve','Réponse / clôture du dossier','Traitement en cours ; preuve : durée à justifier','internal_proposal','Revue à 5 ans pour les preuves minimales : indicateur et non délai légal universel. Ne pas supprimer un dossier ouvert.','CNIL — référentiel gestion commerciale'),
 ('export_copies','Copies JSON RGPD','Remise confidentielle','Préparation / publication','24 h / 7 jours','existing_configuration','Refus d’accès à échéance, nettoyage horaire des copies expirées ; contrôler les exécutions.','bikawo-privacy-delivery-expiry'),
 ('backups','Sauvegardes et restaurations','Continuité et reprise','Création sauvegarde','À vérifier selon offre et configuration','verify_external','Limiter accès, documenter cycle ; après restauration réappliquer les suppressions et restrictions justifiées.','Supabase — configuration à confirmer');

-- Read-only count of signals, never a list of records to delete. The rules
-- deliberately do not implement retention decisions for incomplete dates.
CREATE FUNCTION public.bikawo_admin_retention_overview()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('generated_at',now(),'automatic_purge_enabled',false,
 'rules',(SELECT jsonb_agg(to_jsonb(r) ORDER BY code) FROM public.bikawo_retention_rules r),
 'signals',jsonb_build_object(
 'comptes_sans_connexion_recente',(SELECT count(*) FROM auth.users WHERE coalesce(last_sign_in_at,created_at)<now()-interval '2 years'),
 'candidatures_non_modifiees_3_mois',(SELECT count(*) FROM public.job_applications WHERE coalesce(updated_at,created_at)<now()-interval '3 months'),
 'demandes_confidentialite_echeance_atteinte',(SELECT count(*) FROM public.bikawo_privacy_requests WHERE status IN ('pending','processing') AND due_at<=now()),
 'demandes_effacement_echeance_atteinte',(SELECT count(*) FROM public.account_deletion_requests WHERE status='pending' AND scheduled_at<=now()),
 'preuves_rgpd_plus_5_ans',(SELECT count(*) FROM public.bikawo_rights_evidence WHERE occurred_at<now()-interval '5 years'),
 'copies_rgpd_expirees_non_purgees',(SELECT count(*) FROM public.bikawo_privacy_deliveries WHERE payload IS NOT NULL AND expires_at<=now()),
 'journaux_admin_plus_2_ans',(SELECT count(*) FROM public.admin_actions_log WHERE created_at<now()-interval '2 years'),
 'alertes_resolues_plus_30_jours',(SELECT count(*) FROM public.system_alerts WHERE resolved=true AND resolved_at<now()-interval '30 days')
 )) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_admin_retention_overview() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_retention_overview() TO authenticated;
COMMIT;
