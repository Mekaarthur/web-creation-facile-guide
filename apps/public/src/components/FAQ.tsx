import { useState } from "react";
import { Card } from "@/components/ui/card";
import { ChevronDown, ChevronUp, HelpCircle, Heart } from "lucide-react";
import { useTranslation } from 'react-i18next';
import { Link } from "react-router-dom";

const FAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const { t, i18n } = useTranslation();
  const en = (i18n.resolvedLanguage || i18n.language || "fr").startsWith("en");
  const copy = (fr: string, english: string) => en ? english : fr;

  const faqs = [
    { category: copy("Découvrir Bikawô", "Discover Bikawô"), questions: [
      { question: copy("Que propose Bikawô ?", "What does Bikawô offer?"), answer: copy("Huit packages personnalisables et des services à l’unité pour organiser votre quotidien, selon vos besoins et votre budget.", "Eight customisable packages and individual services to organise your daily life around your needs and budget.") },
      { question: copy("Où intervenez-vous ?", "Where do you operate?"), answer: copy("Nous intervenons dans les huit départements d’Île-de-France. La recherche d’un intervenant adapté se fait après réservation.", "We operate across all eight departments of Île-de-France. We look for a suitable provider after booking.") },
      { question: copy("Package ou service à l’unité ?", "Package or individual service?"), answer: copy("Pour un besoin ponctuel, choisissez un service à l’unité. Pour plusieurs besoins, composez un programme à partir des packages.", "Choose an individual service for occasional needs. For multiple needs, build a programme from our packages.") }
    ] },
    { category: copy("Réservation et paiement", "Booking and payment"), questions: [
      { question: copy("Comment réserver ?", "How do I book?"), answer: copy("Choisissez votre prestation, votre créneau et votre adresse. Vérifiez le prix avant de payer. Bikawô recherche ensuite un intervenant adapté.", "Choose your service, time and address. Review the price before paying. Bikawô then looks for a suitable provider.") },
      { question: copy("Combien de temps à l’avance ?", "How far in advance?"), answer: copy("Pour une réservation ordinaire, prévoyez au moins 12 heures ouvrées (9 h–18 h). Certaines prestations de nuit ou d’urgence suivent des règles particulières.", "For standard bookings, allow at least 12 business hours (9 am–6 pm). Some night or urgent services have specific rules.") },
      { question: copy("Comment connaître le prix ?", "How do I find the price?"), answer: copy("Le montant dépend de la prestation, de la durée et des options. Le total est présenté avant règlement.", "The amount depends on the service, duration and options. The total is shown before payment.") },
      { question: copy("Puis-je bénéficier d’un crédit d’impôt ?", "Can I get a tax credit?"), answer: copy("Certaines prestations peuvent ouvrir droit à un avantage fiscal annuel, sous conditions. L’avance immédiate n’est pas disponible : le montant total reste à régler.", "Some services may qualify for an annual tax credit, subject to conditions. Immediate tax credit is not available: the full amount remains payable.") },
      { question: copy("Comment modifier ou annuler ?", "How do I change or cancel?"), answer: copy("Consultez votre espace personnel et les conditions applicables à votre commande. Contactez notre équipe si vous avez besoin d’aide.", "Check your account and the terms applicable to your order. Contact our team if you need help.") }
    ] },
    { category: copy("Vos besoins au quotidien", "Your everyday needs"), questions: [
      { question: copy("Quels services pour mon foyer ?", "What services are available for my home?"), answer: copy("Bika Maison regroupe notamment les prestations d’entretien du foyer, de repassage et de préparation des repas. Consultez le catalogue pour les prestations proposées.", "Bika Maison includes home cleaning, ironing and meal preparation. See the catalogue for the available services.") },
      { question: copy("Comment organiser la garde d’enfants ?", "How do I organise childcare?"), answer: copy("Consultez Bika Kids et précisez vos besoins dans le formulaire. Les conditions d’âge et les prestations proposées doivent être vérifiées avant réservation.", "Explore Bika Kids and state your needs in the form. Check age requirements and available services before booking.") },
      { question: copy("Puis-je demander le même intervenant ?", "Can I request the same provider?"), answer: copy("Nous favorisons la continuité lorsque les compétences et disponibilités le permettent. Un package peut mobiliser plusieurs intervenants.", "We aim for continuity where skills and availability allow. A package may involve several providers.") },
      { question: copy("Et pour les autres besoins ?", "What about other needs?"), answer: copy("Explorez les univers Bika Vie, Travel, Animals, Seniors, Pro et Plus. Le détail de chaque prestation est présenté dans le catalogue.", "Explore Bika Vie, Travel, Animals, Seniors, Pro and Plus. The catalogue describes each service.") }
    ] },
    { category: copy("Accompagnement et confidentialité", "Support and privacy"), questions: [
      { question: copy("Comment joindre Bikawô ?", "How do I contact Bikawô?"), answer: copy("Écrivez à contact@bikawo.com ou appelez le 06 09 08 53 90. Le guide automatique du site répond aux questions courantes sans garantir une réponse humaine immédiate.", "Write to contact@bikawo.com or call +33 6 09 08 53 90. The automated guide answers common questions without promising an immediate human response.") },
      { question: copy("Comment mes données sont-elles utilisées ?", "How is my information used?"), answer: copy("Consultez notre politique de confidentialité et vos préférences de cookies. Ne communiquez pas de données personnelles dans le guide automatique.", "Read our privacy policy and your cookie preferences. Do not share personal data in the automated guide.") }
    ] }
  ];

  const toggleQuestion = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  let questionIndex = 0;

  return (
    <section className="py-20 bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center space-y-4 mb-16 animate-fade-in-up">
          <div className="inline-flex items-center space-x-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium">
            <HelpCircle className="w-4 h-4" />
            <span>{t('faq.badge')}</span>
          </div>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground">
            {t('faq.title')}
            <span className="block bg-gradient-hero bg-clip-text text-transparent">
              {t('faq.titleHighlight')}
            </span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {t('faq.subtitle')}
          </p>
        </div>

        {/* FAQ Categories */}
        <div className="space-y-8">
          {faqs.map((category, categoryIndex) => (
            <div key={categoryIndex} className="animate-fade-in-up" style={{ animationDelay: `${categoryIndex * 0.1}s` }}>
              <h3 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
                <Heart className="w-5 h-5 text-primary" />
                {category.category}
              </h3>
              
              <div className="space-y-3">
                {category.questions.map((faq, index) => {
                  const currentQuestionIndex = questionIndex++;
                  return (
                    <Card 
                      key={index}
                      className="overflow-hidden border-primary/10 hover:shadow-soft transition-all duration-300"
                    >
                      <button
                        aria-expanded={openIndex === currentQuestionIndex}
                        onClick={() => toggleQuestion(currentQuestionIndex)}
                        className="w-full p-6 text-left flex justify-between items-center hover:bg-muted/30 transition-colors"
                      >
                        <span className="font-medium text-foreground pr-4">
                          {faq.question}
                        </span>
                        {openIndex === currentQuestionIndex ? (
                          <ChevronUp className="w-5 h-5 text-primary flex-shrink-0" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-primary flex-shrink-0" />
                        )}
                      </button>
                      
                      {openIndex === currentQuestionIndex && (
                        <div className="px-6 pb-6 pt-0 border-t border-border animate-fade-in">
                          <p className="text-muted-foreground leading-relaxed">
                            {faq.answer}
                          </p>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Contact CTA */}
        <div className="text-center mt-16 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
          <Card className="p-8 bg-gradient-cocon border-primary/10">
            <h3 className="text-2xl font-bold text-foreground mb-4">
              {t('faq.ctaTitle')}
            </h3>
            <p className="text-muted-foreground mb-6">
              {t('faq.ctaSubtitle')}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/contact">
                <button className="px-6 py-3 bg-gradient-primary text-white rounded-lg font-medium hover:shadow-glow transition-all">
                  {t('faq.ctaContact')}
                </button>
              </Link>
              <a href="tel:+33609085390">
                <button className="px-6 py-3 border border-primary text-primary rounded-lg font-medium hover:bg-primary/5 transition-all">
                  {t('faq.ctaAppointment')}
                </button>
              </a>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
};

export default FAQ;