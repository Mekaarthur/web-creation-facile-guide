export type GuideLanguage = "fr" | "en";
type Action = { label: string; to: string };
type Answer = { text: string; actions: Action[] };

export function guideAnswer(question: string, language: GuideLanguage): Answer {
  const en = language === "en";
  const copy = (fr: string, english: string) => en ? english : fr;
  const q = question.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const has = (pattern: RegExp) => pattern.test(q);
  const packages = { label: copy("Découvrir les packages", "Explore packages"), to: "/packages" };
  const services = { label: copy("Services à l’unité", "Individual services"), to: "/services" };
  const contact = { label: copy("Contacter Bikawô", "Contact Bikawô"), to: "/contact" };
  const help = { label: copy("Centre d’aide", "Help centre"), to: "/aide" };
  const tax = { label: copy("Comprendre le crédit d’impôt", "Learn about tax credits"), to: "/credit-impot" };
  const account = { label: copy("Mon espace personnel", "My account"), to: "/espace-personnel" };
  const answer = (fr: string, english: string, actions: Action[]): Answer => ({ text: copy(fr, english), actions });

  if (has(/\b(annul\w*|rembours\w*|litige|reclam\w*|modifi\w*|cancel\w*|refund\w*|complaint|reschedul\w*)\b/))
    return answer("Pour modifier ou annuler une réservation, consultez votre espace personnel et les conditions applicables. Notre équipe pourra vous accompagner si nécessaire. Je ne peux pas modifier une commande depuis ce chat.", "To change or cancel a booking, check your account and the applicable terms. Our team can help if needed. I cannot change a booking in this chat.", [account, help, contact]);
  if (has(/\b(credit|impot|fiscal\w*|sap|tax|cesu|avance immediate)\b/))
    return answer("Certaines prestations peuvent ouvrir droit à un crédit d’impôt annuel, sous conditions. L’estimation est affichée lorsque la prestation est potentiellement éligible. Vous réglez le montant total aujourd’hui : Bikawô ne propose pas encore l’avance immédiate.", "Some services may qualify for an annual tax credit, subject to conditions. An estimate is shown when a service is potentially eligible. You pay the full amount today: immediate tax credit is not yet available.", [tax, services]);
  if (has(/\b(devenir prestataire|candidature|recrut\w*|emploi|become a provider|apply|job)\b/))
    return answer("Vous souhaitez rejoindre Bikawô ? Découvrez le parcours de candidature. L’équipe pourra vous renseigner sur les pièces et conditions nécessaires.", "Would you like to join Bikawô? Explore the application process. Our team can explain the required documents and conditions.", [{label: copy("Candidater", "Apply"), to: "/candidature-prestataire"}, contact]);
  if (has(/\b(conseiller|humain|contact\w*|telephone|email|agent|human|support|phone|advisor)\b/))
    return answer("Notre équipe peut vous accompagner. Appelez le 06 09 08 53 90 ou écrivez à contact@bikawo.com. Ce chat ne crée pas de demande de rappel.", "Our team can help. Call +33 6 09 08 53 90 or email contact@bikawo.com. This chat does not create callback requests.", [contact]);
  if (has(/\b(paiement|payer|stripe|payment|pay|carte|card)\b/))
    return answer("Le montant complet est présenté avant validation de la commande. Effectuez votre paiement uniquement depuis le parcours de réservation sécurisé. Ne partagez jamais vos coordonnées bancaires ici.", "The full amount is shown before you confirm your order. Pay only through the secure booking flow. Never share banking details here.", [packages, services, contact]);
  if (has(/\b(zone|ville|departement|paris|ile.de.france|region|area|location|coverage)\b/))
    return answer("Bikawô intervient à domicile en Île-de-France, dans les huit départements. La recherche d’un intervenant adapté intervient après réservation. Indiquez votre adresse dans le formulaire, pas dans ce chat.", "Bikawô provides home services across all eight departments of Île-de-France. We look for a suitable provider after booking. Enter your address in the booking form, not in this chat.", [{label: copy("Zones d’intervention", "Service areas"), to: "/services/zone/ile-de-france"}, services]);
  if (has(/\b(delai|heure\w*|reserv\w*|disponib\w*|booking|book|availability|notice)\b/))
    return answer("Choisissez votre prestation, vos horaires et votre adresse. Pour les réservations ordinaires, prévoyez au moins 12 heures ouvrées (9 h–18 h). Des règles spécifiques existent pour certaines prestations de nuit ou d’urgence. Après règlement, Bikawô recherche un intervenant adapté ; sa disponibilité n’est pas garantie à l’avance.", "Choose your service, time and address. For standard bookings, allow at least 12 business hours (9 am–6 pm). Some night or urgent services have specific rules. After payment, Bikawô looks for a suitable provider; availability is not guaranteed in advance.", [services, packages]);
  if (has(/\b(prix|tarif\w*|cout|budget|price\w*|cost|rate\w*|combien)\b/))
    return answer("Les tarifs dépendent de la prestation, de la durée et des options. Le prix est affiché dans le catalogue ou le configurateur avant règlement. Je préfère vous orienter vers le tarif actuel plutôt que donner un montant approximatif.", "Prices depend on the service, duration and options. The current price is shown in the catalogue or configurator before payment. I prefer to direct you to the actual price rather than estimate it.", [services, packages]);
  if (has(/\b(package\w*|programme\w*|parent solo|famille serenite|active|autonomie|repit|soiree libre|vacances sereines|sur mesure|bundle\w*)\b/))
    return answer("Bikawô propose huit packages : Active, Famille Sérénité, Parent Solo, Vacances Sereines, Soirée Libre, Répit, Autonomie et Sur Mesure. Ils permettent de composer un programme selon les besoins de votre foyer, plutôt que de réserver chaque prestation séparément.", "Bikawô offers eight packages: Active, Famille Sérénité, Parent Solo, Vacances Sereines, Soirée Libre, Répit, Autonomie and Sur Mesure. Build a programme around your household’s needs instead of booking each service separately.", [packages, services]);
  const worlds: Array<[RegExp, string, string, string]> = [
    [/\b(menage|repassage|repas|cuisine|courses|cleaning|ironing|meal\w*|cooking)\b/, "Bika Maison", "/bika-maison", "maison"],
    [/\b(enfant\w*|garde|baby.sitt\w*|scolaire|child\w*|homework)\b/, "Bika Kids", "/bika-kids", "kids"],
    [/\b(senior\w*|aine\w*|agee\w*|elderly|older)\b/, "Bika Seniors", "/bika-seniors", "seniors"],
    [/\b(animal\w*|chien\w*|chat\w*|pet\w*|dog\w*)\b/, "Bika Animals", "/bika-animals", "animals"],
    [/\b(administrati\w*|paperasse|organisation|paperwork|admin\w*)\b/, "Bika Vie", "/bika-vie", "vie"],
    [/\b(voyage\w*|vacance\w*|travel|trip\w*)\b/, "Bika Travel", "/bika-travel", "travel"],
    [/\b(entreprise\w*|bureau\w*|business|office\w*)\b/, "Bikawô Pro", "/bika-pro", "pro"],
  ];
  const matches = worlds.filter(([pattern]) => has(pattern));
  if (matches.length) return answer(
    "Voici les univers qui peuvent correspondre à votre besoin : " + matches.map(m => m[1]).join(", ") + ". Consultez les prestations réellement proposées. Pour plusieurs besoins, découvrez aussi les packages.",
    "These categories may suit your needs: " + matches.map(m => m[1]).join(", ") + ". Explore the available services. For multiple needs, also explore packages.",
    [...matches.map(([,label,to]) => ({label,to})), packages]);
  return answer("Je peux vous orienter sur les packages, les services à l’unité, la réservation, les tarifs, les zones et le crédit d’impôt. Pour une demande personnelle ou une question que je ne reconnais pas, contactez notre équipe.", "I can guide you through packages, individual services, booking, prices, coverage and tax credits. For a personal request or a question I cannot recognise, contact our team.", [packages, services, contact]);
}
