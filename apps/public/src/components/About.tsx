import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, HeartHandshake, House, MapPin, Users, ListChecks, MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import EditorialPageHero from "@/components/editorial/EditorialPageHero";
import familySupport from "@/assets/hero-family-support.jpg";
import diverseFamily from "@/assets/diverse-family.jpg";

export default function About(){
  const {i18n}=useTranslation();
  const en=(i18n.resolvedLanguage||i18n.language||"fr").startsWith("en");
  const copy=(fr:string,english:string)=>en?english:fr;
  const promises=[
    {icon:HeartHandshake,title:copy("Une aide sans jugement","Support without judgement"),text:copy("Chaque foyer a son histoire. Nous partons de vos besoins plutôt que d’un modèle de famille unique.","Every household has its own story. We start with your needs, not a single model of family life.")},
    {icon:ListChecks,title:copy("Des choix compréhensibles","Clear choices"),text:copy("Des prestations à l’unité, des packages personnalisables et des informations pour mieux comprendre les démarches et les coûts.","One-off services, customisable packages and information to help you understand the steps and costs.")},
    {icon:Users,title:copy("Une organisation qui vous ressemble","An arrangement that suits you"),text:copy("Vos horaires, votre budget, vos habitudes et les besoins de vos proches orientent la composition de votre programme.","Your schedule, budget, habits and the needs of loved ones guide your programme.")},
    {icon:MessageCircle,title:copy("Une relation humaine","Human support"),text:copy("Nous voulons garder une équipe accessible pour vos questions, les ajustements et le suivi des interventions.","We aim to keep our team accessible for questions, adjustments and follow-up.")}
  ];
  const button="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";
  const secondary="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 font-semibold text-foreground hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";
  return <section id="about" className="bg-background">
    <EditorialPageHero eyebrow={copy("L’histoire de Bikawô","The Bikawô story")} title={copy("Votre quotidien,","Your everyday life,")} accent={copy("un peu plus léger.","a little lighter.")} description={copy("Bikawô est né d’une réalité simple : trouver de l’aide lorsqu’on en a besoin ne devrait pas être un parcours du combattant. Nous voulons rendre les services à domicile plus accessibles, compréhensibles et adaptés à la vraie vie.","Bikawô grew out of a simple reality: finding help when you need it should not be an obstacle course. We want home services to be more accessible, understandable and suited to real life.")}>
      <a href="#notre-histoire" className="inline-flex items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline">{copy("Découvrir notre histoire","Discover our story")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></a>
    </EditorialPageHero>
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <section id="notre-histoire" aria-labelledby="about-story-heading" className="grid scroll-mt-24 items-center gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <div>
          <p className="text-sm font-semibold text-primary">{copy("01 — Notre histoire","01 — Our story")}</p>
          <h2 id="about-story-heading" className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{copy("Une expérience vécue, une conviction partagée.","A lived experience, a shared conviction.")}</h2>
          <blockquote className="mt-6 border-l-4 border-primary pl-5">
            <p className="text-lg font-medium leading-relaxed text-foreground sm:text-xl">{copy("« Je suis maman, et comme beaucoup… j’ai connu la galère. »","“I am a mother, and like many others… I have struggled.”")}</p>
            <footer className="mt-3 text-sm font-semibold text-primary">{copy("Anita, cofondatrice de Bikawô","Anita, co-founder of Bikawô")}</footer>
          </blockquote>
          <p className="mt-5 leading-relaxed text-muted-foreground">{copy("Arrivée en France pour mes études, j’ai découvert à la naissance de ma fille combien il pouvait être difficile de concilier garde d’enfants, travail et organisation du foyer. Les services à domicile me paraissaient parfois hors de portée, et je connaissais mal les dispositifs qui pouvaient les rendre plus accessibles.","Having come to France to study, I discovered when my daughter was born how difficult it could be to balance childcare, work and running a household. Home services sometimes seemed out of reach, and I knew little about the schemes that might make them more accessible.")}</p>
          <p className="mt-4 leading-relaxed text-muted-foreground">{copy("En échangeant avec d’autres familles, j’ai compris que cette difficulté dépassait mon histoire personnelle. Avec mon compagnon, nous avons imaginé Bikawô : une façon de trouver de l’aide, de la planifier et de reprendre un peu de temps pour soi et ses proches.","Talking to other families, I realised this difficulty went beyond my own experience. Together with my partner, we imagined Bikawô: a way to find help, plan it and reclaim a little time for yourself and your loved ones.")}</p>
        </div>
        <figure className="min-w-0">
          <img src={familySupport} alt={copy("Une mère avec son bébé et une autre personne dans un salon","A mother with her baby and another person in a living room")} className="aspect-[4/3] w-full rounded-[1.75rem] object-cover object-center" loading="lazy" decoding="async"/>
          <figcaption className="mt-2 text-xs text-muted-foreground">{copy("Scène illustrative du quotidien familial.","Illustrative scene of family life.")}</figcaption>
        </figure>
      </section>
      <section aria-labelledby="about-inclusion-heading" className="mt-12 grid items-center gap-8 rounded-3xl bg-[#fbf8f3] p-5 dark:bg-card sm:p-8 lg:mt-20 lg:grid-cols-[1fr_1.15fr] lg:gap-12 lg:p-10">
        <figure className="order-2 min-w-0 lg:order-1">
          <img src={diverseFamily} alt={copy("Une famille réunie à la maison","A family together at home")} className="aspect-[4/3] w-full rounded-2xl object-cover object-center" loading="lazy" decoding="async"/>
          <figcaption className="mt-2 text-xs text-muted-foreground">{copy("Photographie illustrative ; il ne s’agit pas d’un témoignage client.","Illustrative image; not a customer testimonial.")}</figcaption>
        </figure>
        <div className="order-1 lg:order-2">
          <p className="text-sm font-semibold text-primary">{copy("02 — Notre conviction","02 — Our conviction")}</p>
          <h2 id="about-inclusion-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{copy("Il n’existe pas une seule façon d’être une famille.","There is no single way to be a family.")}</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">{copy("Parents solos, familles recomposées, aidants, personnes éloignées de leur réseau familial ou issues de parcours et de cultures différents : chacun peut avoir besoin d’un relais. Le manque de temps, d’informations ou de solutions adaptées ne devrait pas être un obstacle supplémentaire.","Single parents, blended families, carers, people far from their family network or from different backgrounds and cultures: anyone may need support. A lack of time, information or suitable options should not become another barrier.")}</p>
          <p className="mt-4 leading-relaxed text-muted-foreground">{copy("Notre ambition est de faciliter l’accès aux services à domicile, sans jugement, en tenant compte de la diversité des rythmes de vie et des situations familiales.","Our aim is to make home services easier to access, without judgement, while taking different lifestyles and family situations into account.")}</p>
        </div>
      </section>
      <section aria-labelledby="about-solutions-heading" className="mt-12 lg:mt-20">
        <p className="text-sm font-semibold text-primary">{copy("03 — Notre réponse","03 — Our approach")}</p>
        <h2 id="about-solutions-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{copy("À chaque besoin, une façon de s’organiser.","A way to organise every kind of need.")}</h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">{copy("Une soirée à préparer, une semaine chargée, un proche à accompagner ou simplement quelques tâches à déléguer : choisissez le format qui correspond à votre situation.","A night out to plan, a busy week, a loved one who needs support or simply a few tasks to delegate: choose the format that suits your situation.")}</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <article className="flex flex-col rounded-2xl border border-border bg-card p-6">
            <CalendarDays className="h-7 w-7 text-primary" aria-hidden="true"/>
            <h3 className="mt-4 text-xl font-bold">{copy("Les huit packages","Eight packages")}</h3>
            <p className="mt-2 flex-1 leading-relaxed text-muted-foreground">{copy("Combinez plusieurs prestations dans un programme personnalisable : entretien du foyer, garde d’enfants, repas et autres besoins selon la formule.","Combine services in a customisable programme: housekeeping, childcare, meals and other needs depending on the package.")}</p>
            <Link to="/packages" className={button+" mt-5 self-start"}>{copy("Découvrir les packages","Explore packages")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
          </article>
          <article className="flex flex-col rounded-2xl border border-border bg-card p-6">
            <House className="h-7 w-7 text-primary" aria-hidden="true"/>
            <h3 className="mt-4 text-xl font-bold">{copy("Les services à l’unité","One-off services")}</h3>
            <p className="mt-2 flex-1 leading-relaxed text-muted-foreground">{copy("Pour un besoin ponctuel, choisissez une prestation et indiquez les dates, horaires et informations utiles. L’intervention dépend de la faisabilité et des disponibilités.","For an occasional need, choose a service and provide the dates, times and relevant information. Delivery depends on feasibility and availability.")}</p>
            <Link to="/services" className={secondary+" mt-5 self-start"}>{copy("Voir les services","Explore services")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
          </article>
        </div>
        <div className="mt-4 rounded-2xl border border-border bg-muted/40 p-5">
          <h3 className="font-semibold">{copy("Comprendre le coût réel de l’aide","Understanding the cost of help")}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy("Certaines prestations peuvent ouvrir droit à un avantage fiscal sous conditions. Nous vous proposons des informations pour comprendre les démarches, sans présumer de votre éligibilité.","Some services may qualify for tax benefits subject to conditions. We provide information to help you understand the process without assuming your eligibility.")}</p>
          <Link to="/credit-impot" className="mt-3 inline-flex items-center gap-2 font-semibold text-primary hover:underline">{copy("Comprendre le crédit d’impôt","Understand the tax credit")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
        </div>
      </section>
      <section aria-labelledby="about-values-heading" className="mt-12 lg:mt-20">
        <p className="text-sm font-semibold text-primary">{copy("04 — Nos engagements","04 — Our commitments")}</p>
        <h2 id="about-values-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{copy("Ce qui nous guide.","What guides us.")}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {promises.map(({icon:Icon,title,text},index)=><article key={index} className="rounded-2xl border border-border bg-card p-5"><Icon className="h-7 w-7 text-primary" aria-hidden="true"/><h3 className="mt-4 font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p></article>)}
        </div>
      </section>
      <section aria-labelledby="about-region-heading" className="mt-12 rounded-3xl bg-[#fbf8f3] p-6 dark:bg-card sm:p-8 lg:mt-20 lg:p-10">
        <MapPin className="h-7 w-7 text-primary" aria-hidden="true"/>
        <h2 id="about-region-heading" className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{copy("Une aide de proximité en Île-de-France.","Local support in Île-de-France.")}</h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">{copy("Nous construisons un réseau d’intervenants pour accompagner les foyers de la région. Les possibilités d’intervention varient selon le lieu, la prestation et les disponibilités.","We are building a network of providers to support households across the region. Service availability varies by location, service and schedule.")}</p>
        <div className="mt-5 flex flex-wrap gap-3"><Link to="/services/zone/ile-de-france" className={secondary}>{copy("Voir les zones d’intervention","Explore service areas")}</Link><Link to="/contact" className={button}>{copy("Parlons de vos besoins","Let’s discuss your needs")}</Link></div>
      </section>
      <section aria-labelledby="about-join-heading" className="mt-12 grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7 lg:mt-16">
        <div><h2 id="about-join-heading" className="text-xl font-bold">{copy("Vous souhaitez devenir intervenant ?","Would you like to become a provider?")}</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy("Découvrez notre fonctionnement et les étapes de candidature.","Learn how Bikawô works and how to apply.")}</p></div>
        <Link to="/nous-recrutons" className={secondary}>{copy("Nous rejoindre","Join us")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
      </section>
    </div>
  </section>;
}
