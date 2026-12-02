import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import jsPDF from "https://esm.sh/jspdf@2.5.1";
import { corsHeaders } from "../_shared/cors.ts";

const date = new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeZone:"Europe/Paris"});
const amount = (cents: number) => `${(cents/100).toFixed(2).replace(".",",")} EUR`;
type Line = {
  performed_at:string; minutes:number; worker:string; worker_number:string; beneficiary:string;
  address:string; service:string; cents:number;
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null,{headers:corsHeaders});
  if (req.method !== "POST") return new Response(null,{status:405,headers:corsHeaders});
  const authorization = req.headers.get("Authorization");
  if (!authorization) return new Response(null,{status:401,headers:corsHeaders});
  try {
    const client = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
      global:{headers:{Authorization:authorization}},
    });
    const {data:{user},error:authError} = await client.auth.getUser();
    if (authError || !user) return new Response(null,{status:401,headers:corsHeaders});
    const { statementId } = await req.json();
    const result = await client.from("family_package_annual_statements").select("*").eq("id",statementId).maybeSingle();
    if (!result.data || result.error) return new Response(null,{status:404,headers:corsHeaders});
    const statement = result.data;
    const doc = new jsPDF();
    let y = 20;
    function write(value: string,size = 10) {
      doc.setFontSize(size);
      for (const line of doc.splitTextToSize(value,178) as string[]) {
        if (y>275) {
          doc.addPage();
          doc.setFontSize(10);
          doc.text("Bikawo - Document de test",16,16);
          y=25;
          doc.setFontSize(size);
        }
        doc.text(line,16,y);
        y+=size*0.49;
      }
    }
    write("DOCUMENT DE TEST - NE PAS JOINDRE A UNE DECLARATION",10);
    write(`Attestation fiscale annuelle - ${statement.tax_year}`,17);
    write("Périmètre : prestations des packages Bikawo.");
    y+=5;
    write(`Organisme : ${statement.organization}`);
    write(statement.organization_address);
    write(`Déclaration SAP : ${statement.sap_number} - ${statement.sap_registered_on}`);
    write(`Référence : ${statement.id}`);
    write(`Émise le ${date.format(new Date(statement.issued_at))}`);
    y+=5;
    for (const line of statement.lines as Line[]) {
      write(`${date.format(new Date(line.performed_at))} - ${line.service} - ${line.minutes} min - ${amount(line.cents)}`);
      write(`Bénéficiaire : ${line.beneficiary} - ${line.address}`);
      write(`Intervenant : ${line.worker} - N° ${line.worker_number}`);
      y+=4;
    }
    write(`Montant net retenu : ${amount(statement.total_cents)}`,14);
    return new Response(doc.output("arraybuffer"),{headers:{
      ...corsHeaders,"Content-Type":"application/pdf","Cache-Control":"no-store",
      "Content-Disposition":`attachment; filename="Bikawo-attestation-test-${statement.tax_year}.pdf"`,
    }});
  } catch {
    return new Response(null,{status:502,headers:corsHeaders});
  }
});
