import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { usePublicCopy } from '@/hooks/usePublicCopy';

type Summary={reviewed_cents:number;reviewed_count:number;pending_count:number};
export function TaxCreditSavings(){
  const {user}=useAuth();
  const {copy,locale}=usePublicCopy();
  const currentYear=Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Paris'}).format(new Date()));
  const [year,setYear]=useState(currentYear);
  const query=useQuery({
    queryKey:['sap-reviewed-summary',user?.id,year],
    enabled:!!user,
    queryFn:async()=>{
      const db=supabase as unknown as import('@supabase/supabase-js').SupabaseClient;
      const {data,error}=await db.rpc('my_sap_reviewed_summary',{p_year:year});
      if(error) throw error;
      return data as Summary;
    }
  });
  const data=query.data;
  const amount=(cents:number)=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR'}).format(cents/100);
  return <section className="space-y-4">
    <label className="flex flex-wrap items-center gap-3 font-medium">{copy('Année de paiement','Payment year')}
      <select className="rounded-lg border bg-background px-3 py-2" value={year} onChange={e=>setYear(Number(e.target.value))}>{Array.from({length:Math.min(5,currentYear-1999)},(_,i)=>currentYear-i).map(y=><option key={y}>{y}</option>)}</select>
    </label>
    {query.isPending?<p role="status">{copy('Chargement…','Loading…')}</p>:query.isError?<p role="alert">{copy('Le suivi fiscal est momentanément indisponible.','Tax tracking is temporarily unavailable.')}</p>:data&&<>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{copy('Base contrôlée par Bikawô','Amount reviewed by Bikawô')}</p><strong className="text-xl">{amount(data.reviewed_cents)}</strong><p className="text-xs text-muted-foreground">{data.reviewed_count} {copy('ligne(s) contrôlée(s)','reviewed item(s)')}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{copy('Crédit d’impôt estimé avant plafonds','Estimated tax credit before limits')}</p><strong className="text-xl text-emerald-800 dark:text-emerald-300">{amount(Math.floor(data.reviewed_cents/2))}</strong><p className="text-xs text-muted-foreground">{data.pending_count} {copy('ligne(s) restant à contrôler','item(s) pending review')}</p></div>
      </div>
      <p className="text-sm text-muted-foreground">{copy('Prestations individuelles et packages ayant fait l’objet d’un contrôle interne. Les remboursements non rapprochés et les dossiers incomplets sont exclus de cette base. Ce suivi ne constitue pas une attestation fiscale officielle.','Individual services and packages reviewed internally. Incomplete records and payments with refund issues are excluded. This summary is not an official tax certificate.')}</p>
    </>}
  </section>;
}
