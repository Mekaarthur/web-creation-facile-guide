import { useState } from 'react';
import PrivacyDelivery from '@/components/admin/PrivacyDelivery';
import ErasureDiagnostic from '@/components/admin/ErasureDiagnostic';
import ErasureReview from '@/components/admin/ErasureReview';
import RightsEvidence from '@/components/admin/RightsEvidence';
import RetentionOverview from '@/components/admin/RetentionOverview';
import ProcessingRegister from '@/components/admin/ProcessingRegister';
import { listPrivacyRequests, updatePrivacyStatus, preparePrivacyExport, PRIVACY_PAGE_SIZE, fetchDeletionRequests, type DeletionRequest } from '@/services/privacyRequestsService';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Clock, User, AlertTriangle } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { fr } from 'date-fns/locale';

const REQUESTS_KEY = ['rgpd-deletion-requests'] as const;

const RgpdDeletions = () => {

  const { data: requests = [], isLoading: loading, isError } = useQuery<DeletionRequest[]>({
    queryKey: REQUESTS_KEY,
    queryFn: fetchDeletionRequests,
  });

  const [page,setPage]=useState(0);
  const [filter,setFilter]=useState("pending");
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState("");
  const privacy = useQuery({
    queryKey: ["bikawo-admin-privacy-requests",page,filter],
    queryFn: () => listPrivacyRequests(page,filter),
    refetchInterval: 30000,
  });
  const changeStatus=async(id:string,expected:string,status:string)=>{
    if(busy)return;
    if(status!=="processing" && !window.confirm("Confirmez-vous avoir transmis la réponse motivée au demandeur ?"))return;
    setBusy(true);setFeedback("");
    try {
      await updatePrivacyStatus(id,expected,status);
      setFeedback("Statut enregistré.");
      await privacy.refetch();
    } catch {setFeedback("Modification impossible. Actualisez la liste et réessayez.");}
    finally {setBusy(false);}
  };
  const downloadDraft=async(id:string)=>{
    if(busy)return;
    if(!window.confirm("Générer un brouillon confidentiel ? Utilisez un poste autorisé, vérifiez l’identité du demandeur et contrôlez toutes les données avant transmission. Ce fichier est incomplet et ne doit pas être envoyé tel quel."))return;
    setBusy(true);setFeedback("");
    try {
      const draft=await preparePrivacyExport(id);
      const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:"application/json"}));
      const link=document.createElement("a");
      link.href=url;link.download=`bikawo-brouillon-rgpd-${id}.json`;
      document.body.appendChild(link);
      try {link.click();} finally {link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
      setFeedback("Brouillon généré. Complétez et vérifiez le dossier ; aucun fichier n’a été transmis.");
    } catch {setFeedback("Brouillon indisponible. Vérifiez le statut et vos autorisations, ou préparez le dossier manuellement.");}
    finally {setBusy(false);}
  };
  const statusLabels:Record<string,string>={pending:"En attente",processing:"En cours",completed:"Traitée",refused:"Refusée"};

  const daysUntilDeletion = (scheduledAt: string) =>
    differenceInDays(new Date(scheduledAt), new Date());

  const urgencyColor = (days: number) => {
    if (days <= 0) return 'destructive';
    if (days <= 7) return 'destructive';
    if (days <= 14) return 'secondary';
    return 'outline';
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Demandes de suppression RGPD</h1>
          <p className="text-sm text-muted-foreground">Article 17 — Droit à l'effacement</p>
        </div>
      </div>

      {/* Rappel légal */}
      <Card className="border-orange-200 bg-orange-50">
        <CardContent className="p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-orange-800 space-y-1">
            <p className="font-medium">Obligation légale</p>
            <p>Réponse en principe sous un mois, avec prolongation motivée si applicable. Examinez les obligations de conservation et les réservations en cours. L’effacement automatique est suspendu.</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Autres demandes RGPD</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="privacy-filter">Statut</label>
            <select id="privacy-filter" value={filter} disabled={busy} onChange={e=>{setFilter(e.target.value);setPage(0);}} className="border rounded p-2 bg-background">
              <option value="all">Tous</option>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
            </select>
            <Button variant="outline" disabled={busy} onClick={()=>void privacy.refetch()}>Actualiser</Button>
          </div>
          {feedback&&<p role="status">{feedback}</p>}
          {privacy.isError ? <p role="alert">Impossible de charger les demandes.</p> : privacy.isLoading ? <p>Chargement…</p> : !privacy.data?.rows.length ? <p>Aucune demande enregistrée.</p> : privacy.data.rows.map(r=><div key={r.id} className="border rounded-lg p-3 text-sm space-y-1"><strong>{({access:"Accès / copie",rectification:"Rectification",portability:"Portabilité",objection:"Opposition",restriction:"Limitation",withdrawal:"Retrait du consentement"} as Record<string,string>)[r.request_type]||r.request_type}</strong> · {statusLabels[r.status]||r.status}<p>Compte : {r.user_id}</p><p>Échéance : {new Date(r.due_at).toLocaleDateString("fr-FR")}</p>{r.details&&<p className="whitespace-pre-wrap break-words">{r.details}</p>}
            <div className="flex flex-wrap gap-2">
              {r.status==="pending"&&<Button disabled={busy} size="sm" onClick={()=>void changeStatus(r.id,r.status,"processing")}>Prendre en charge</Button>}
              {r.status==="processing"&&["access","portability"].includes(r.request_type)&&<Button disabled={busy} variant="outline" size="sm" onClick={()=>void downloadDraft(r.id)}>Générer un brouillon JSON</Button>}
              {r.status==="processing"&&<><Button disabled={busy} size="sm" onClick={()=>void changeStatus(r.id,r.status,"completed")}>Marquer traitée</Button><Button disabled={busy} variant="outline" size="sm" onClick={()=>void changeStatus(r.id,r.status,"refused")}>Marquer refusée</Button></>}
            </div>
            {["access","portability"].includes(r.request_type)&&r.status!=="pending"&&<PrivacyDelivery id={r.id} status={r.status}/>}
          </div>)}
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={busy||page===0} onClick={()=>setPage(p=>p-1)}>Précédent</Button>
            <span>Page {page+1} · {privacy.data?.total??0} demande(s)</span>
            <Button variant="outline" disabled={busy||!privacy.data||(page+1)*PRIVACY_PAGE_SIZE>=privacy.data.total} onClick={()=>setPage(p=>p+1)}>Suivant</Button>
          </div>
          <p className="text-xs text-muted-foreground">Examen et réponse manuels ; le brouillon JSON est incomplet et confidentiel, à compléter et contrôler avant toute transmission. Aucune exportation automatique.</p>
        </CardContent>
      </Card>
      <RightsEvidence/>
      <RetentionOverview/>
      <ProcessingRegister/>
      {/* Compteur */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-3xl font-bold text-primary">{requests.length}</div>
            <div className="text-sm text-muted-foreground">En attente</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-3xl font-bold text-destructive">
              {requests.filter(r => daysUntilDeletion(r.scheduled_at) <= 7).length}
            </div>
            <div className="text-sm text-muted-foreground">Urgentes (≤ 7 jours)</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-3xl font-bold text-orange-600">
              {requests.filter(r => daysUntilDeletion(r.scheduled_at) <= 0).length}
            </div>
            <div className="text-sm text-muted-foreground">Échéance atteinte</div>
          </CardContent>
        </Card>
      </div>

      {/* Liste des demandes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Demandes en attente
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : isError ? (<p role="alert" className="text-destructive">Impossible de charger les demandes. Vérifiez votre autorisation.</p>) : requests.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Aucune demande de suppression en attente</p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map(req => {
                const days = daysUntilDeletion(req.scheduled_at);
                const name = [req.first_name, req.last_name].filter(Boolean).join(' ') || 'Utilisateur inconnu';
                const isOverdue = days <= 0;

                return (
                  <div
                    key={req.id}
                    className={`flex flex-wrap items-center justify-between gap-3 p-4 border rounded-lg ${isOverdue ? 'border-destructive/50 bg-destructive/5' : ''}`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center">
                        <User className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{name}</span>
                          <Badge variant={urgencyColor(days) as any}>
                            {isOverdue ? '⚠ Échéance atteinte' : `J-${days}`}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          <div>Demandé le {format(new Date(req.requested_at), 'dd MMM yyyy à HH:mm', { locale: fr })}</div>
                          <div>Échéance indicative le {format(new Date(req.scheduled_at), 'dd MMM yyyy', { locale: fr })}</div>
                          {req.reason && <div className="italic">"{req.reason}"</div>}
                        </div>
                      </div>
                    </div>

                    <Badge variant="outline">Examen manuel</Badge>
                    <ErasureDiagnostic id={req.id}/>
                    <ErasureReview id={req.id}/>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default RgpdDeletions;
