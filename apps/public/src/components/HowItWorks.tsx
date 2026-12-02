import { CalendarDays, CheckCircle2, ClipboardList, CreditCard, MessageCircle, RefreshCw } from "lucide-react";

const steps = [
  { icon: ClipboardList, title: "Indiquez votre besoin", description: "Choisissez un package adapté à votre situation ou partez d’une prestation à l’unité." },
  { icon: CalendarDays, title: "Composez votre réservation", description: "Sélectionnez les prestations, le volume d’heures et les dates qui vous conviennent." },
  { icon: CreditCard, title: "Validez et payez", description: "Après vérification de la couverture, validez votre prix total et votre planning prévisionnel. Le paiement se fait via Stripe." },
  { icon: CheckCircle2, title: "Recevez la confirmation", description: "Bikawô attribue les missions après encaissement. Retrouvez les intervenants et les rendez-vous confirmés dans votre espace." },
  { icon: MessageCircle, title: "Suivez vos prestations", description: "Consultez votre programme, échangez avec les intervenants et transmettez vos demandes de modification." },
  { icon: RefreshCw, title: "Clôturez ou renouvelez", description: "Retrouvez le bilan de votre programme et choisissez de renouveler selon vos prochains besoins." },
];

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-2xl sm:mb-10">
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">De votre choix à votre quotidien</h2>
        <p className="mt-3 text-muted-foreground">Le parcours de réservation en six étapes, depuis votre espace Bikawô.</p>
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map(({icon: Icon,title,description},index) => (
          <li key={title} className="rounded-2xl border border-border/70 bg-card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="rounded-xl bg-primary/10 p-3 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span className="text-sm font-semibold text-muted-foreground">Étape {index+1}/6</span>
            </div>
            <h3 className="text-lg font-semibold text-foreground">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
