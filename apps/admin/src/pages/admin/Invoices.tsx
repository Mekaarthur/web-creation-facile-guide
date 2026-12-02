import {Tabs,TabsList,TabsTrigger,TabsContent} from "@/components/ui/tabs";
import {useSearchParams} from "react-router-dom";
import {useAuth} from "@/hooks/useAuth";
import BillingRefundRegister from "./BillingRefundRegister";
import MandatedBillingPreparation from "./MandatedBillingPreparation";
import SapDocumentPreparation from "./SapDocumentPreparation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileText, Download, Search, Euro, Calendar } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

const AdminInvoices = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const {hasRole}=useAuth(); const admin=hasRole("admin");
  const [params,setParams]=useSearchParams();
  const tabs=[{id:"issued",label:"Factures existantes"},{id:"mandat",label:"Facturation sous mandat"},{id:"refunds",label:"Remboursements et avoirs"},{id:"sap",label:"Fiscalité et NOVA"}].filter(t=>admin||t.id==="issued");
  const current=tabs.some(t=>t.id===params.get("view"))?params.get("view")!:"issued";

  const { data: invoices, isLoading, isError } = useQuery({
    queryKey: ['admin-invoices'],
    enabled: current==='issued',
    queryFn: async () => {
      const { data, error } = await supabase
        .from('invoices')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    }
  });

  const filteredInvoices = invoices?.filter(invoice => 
    invoice.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      paid: { label: "Payée", variant: "default" },
      pending: { label: "En attente", variant: "secondary" },
      overdue: { label: "En retard", variant: "destructive" },
      cancelled: { label: "Annulée", variant: "outline" }
    };
    const config = statusConfig[status] || { label: status, variant: "secondary" };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const totalAmount = invoices?.reduce((sum, inv) => sum + (inv.amount || 0), 0) || 0;
  const paidAmount = invoices?.filter(inv => inv.status === 'paid').reduce((sum, inv) => sum + (inv.amount || 0), 0) || 0;

  function exportRecords(){
    const safe=(v:unknown)=>{let s=String(v??"");if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    const rows=[["Numéro","Date","Montant EUR","Statut"],...(filteredInvoices??[]).map(i=>[i.invoice_number,i.created_at,i.amount,i.status])];
    const url=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(safe).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="Bikawo-registre-factures.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return (
    <div className="space-y-5">
      <header><p className="text-xs font-semibold uppercase tracking-wide text-primary">Finance · Documents</p><h1 className="text-2xl sm:text-3xl font-bold mt-1">Factures et fiscalité</h1><p className="text-sm text-muted-foreground mt-1">Retrouvez les documents existants et les registres de préparation. Les brouillons ne sont pas des factures ou attestations officielles.</p></header>
      <Tabs value={current} onValueChange={v=>{const next=new URLSearchParams(params);if(v==="issued")next.delete("view");else next.set("view",v);setParams(next);}}>
      <TabsList className="h-auto flex flex-wrap justify-start gap-1">{tabs.map(t=><TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>)}</TabsList>
      {admin&&<><TabsContent value="mandat"><MandatedBillingPreparation/></TabsContent><TabsContent value="refunds"><BillingRefundRegister defaultOpen/></TabsContent><TabsContent value="sap"><SapDocumentPreparation/></TabsContent></>}
      <TabsContent value="issued" className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-semibold">Factures enregistrées</h2>
        </div>
        <Button onClick={exportRecords} disabled={isLoading||isError||!invoices}>
          <Download className="h-4 w-4 mr-2" />
          Exporter CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-full">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total factures</p>
              <p className="text-2xl font-bold">{isError?"—":isLoading?"…":invoices?.length??0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-full">
              <Euro className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Montant total</p>
              <p className="text-2xl font-bold">{isError?"—":isLoading?"…":totalAmount.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-full">
              <Calendar className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Montant payé</p>
              <p className="text-2xl font-bold">{isError?"—":isLoading?"…":paidAmount.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap gap-2 items-center justify-between">
            <span>Liste des factures</span>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Rechercher une facture" placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isError ? <p role="alert">Registre indisponible.</p> : isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-12 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° Facture</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Statut</TableHead>

                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      Aucune facture trouvée
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredInvoices?.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                      <TableCell>
                        {format(new Date(invoice.created_at), 'dd MMM yyyy', { locale: fr })}
                      </TableCell>
                      <TableCell>{invoice.amount?.toFixed(2)}€</TableCell>
                      <TableCell>{getStatusBadge(invoice.status)}</TableCell>

                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">Le téléchargement des factures officielles reste à finaliser. Le CSV est un registre, pas une facture.</p>
      </TabsContent></Tabs>
    </div>
  );
};

export default AdminInvoices;
