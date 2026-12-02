import { BadgePercent } from 'lucide-react';
import { Link } from 'react-router-dom';

export function UrssafSection() {
  return (
    <div className="rounded-xl border bg-muted/30 p-4 text-sm">
      <h3 className="flex items-center gap-2 font-semibold">
        <BadgePercent className="h-4 w-4 text-primary" aria-hidden="true" />
        Crédit d’impôt annuel
      </h3>
      <p className="mt-2 text-muted-foreground">
        Vous réglez le montant total aujourd’hui. Les dépenses éligibles peuvent
        ouvrir droit à un crédit d’impôt lors de votre déclaration annuelle,
        selon votre situation et les plafonds applicables.
      </p>
      <Link to="/avance-immediate" className="mt-2 inline-block text-primary underline">
        Comprendre le crédit d’impôt
      </Link>
    </div>
  );
}
