import {usePublicCopy} from "@/hooks/usePublicCopy";
import { BadgePercent } from 'lucide-react';
import { Link } from 'react-router-dom';

export function UrssafSection() {
  const {copy,isEnglish,locale}=usePublicCopy();
  return (
    <div className="rounded-xl border bg-muted/30 p-4 text-sm">
      <h3 className="flex items-center gap-2 font-semibold">
        <BadgePercent className="h-4 w-4 text-primary" aria-hidden="true" />
        {copy("Crédit d’impôt annuel","Annual tax credit")}
      </h3>
      <p className="mt-2 text-muted-foreground">
        {copy("Vous réglez le montant total aujourd’hui. Les dépenses éligibles peuvent ouvrir droit à un crédit d’impôt lors de votre déclaration annuelle, selon votre situation et les plafonds applicables.","You pay the full amount today. Eligible expenses may qualify for a tax credit on your annual return, depending on your circumstances and applicable limits.")}
      </p>
      <Link to="/credit-impot" className="mt-2 inline-block text-primary underline">
        {copy("Comprendre le crédit d’impôt","Learn about tax credit")}
      </Link>
    </div>
  );
}
