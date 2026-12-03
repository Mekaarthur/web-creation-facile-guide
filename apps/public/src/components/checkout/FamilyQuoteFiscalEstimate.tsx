import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { packageEligibleCents,type FiscalQuoteLine } from '@/utils/sapEstimate';
import { AnnualTaxEstimate } from './AnnualTaxEstimate';
import { usePublicCopy } from '@/hooks/usePublicCopy';

export function FamilyQuoteFiscalEstimate({totalCents,lines}:{totalCents:number;lines?:FiscalQuoteLine[]}) {
  const {copy}=usePublicCopy();
  const query=useQuery({
    queryKey:['family-package-sap-estimate-codes'],
    queryFn:async()=>{
      const db=supabase as unknown as import('@supabase/supabase-js').SupabaseClient;
      const {data,error}=await db.rpc('family_package_sap_estimate_codes');
      if(error) throw error;
      return new Set<string>((data??[]).map((row:{service_code:string})=>row.service_code));
    },
    staleTime:0,retry:false
  });
  if(query.isPending) return <p className="text-xs text-muted-foreground" role="status">{copy('Vérification de l’estimation fiscale…','Checking the tax estimate…')}</p>;
  if(query.isError||!query.data||!Array.isArray(lines)) return <p className="text-xs text-muted-foreground">{copy('Estimation fiscale indisponible. Le prix à régler reste inchangé.','Tax estimate unavailable. The price to pay is unchanged.')}</p>;
  return <AnnualTaxEstimate totalCents={totalCents} eligibleCents={packageEligibleCents(lines,query.data)}/>;
}
