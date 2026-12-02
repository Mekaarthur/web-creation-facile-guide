import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const messages: Record<string, [string,string]> = {
  offer: ["Une mission Bikawô vous est proposée","Consultez la proposition dans votre espace intervenant."],
  payment_due: ["Votre programme Bikawô avance","Vos missions sont couvertes. Consultez la prochaine étape dans votre espace."],
  confirmed: ["Votre programme Bikawô est confirmé","Retrouvez vos rendez-vous confirmés dans votre espace."],
  change: ["Une modification vous est proposée","Connectez-vous pour consulter la proposition et y répondre."],
  response: ["Bikawô a répondu à votre demande","Consultez le détail dans votre espace."],
  refund: ["Mise à jour de votre remboursement de test","Le remboursement de test est confirmé. Consultez votre programme."],
};

serve(async (req) => {
  if (req.method !== "POST") return new Response(null,{status:405});
  const secret = Deno.env.get("FAMILY_PACKAGE_EMAIL_WORKER_SECRET");
  if (!secret || req.headers.get("x-worker-secret") !== secret) return new Response(null,{status:401});
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("FAMILY_PACKAGE_EMAIL_FROM");
  const testRecipient = Deno.env.get("FAMILY_PACKAGE_EMAIL_TEST_RECIPIENT");
  const mode = Deno.env.get("FAMILY_PACKAGE_EMAIL_MODE");
  const live = mode === "prepaid";
  if (!key || !from || (!live && (mode !== "test" || !testRecipient))) {
    return new Response(null,{status:503});
  }
  const admin = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data,error} = await admin.rpc(live ? "take_prepaid_family_emails" : "take_family_package_emails");
  if (error) return new Response(null,{status:502});
  let sent = 0;
  let retry = 0;
  let failed = 0;
  for (const entry of data ?? []) {
    const message = live && entry.template === "refund"
      ? ["Votre package Bikawô a été remboursé","Stripe a confirmé le remboursement intégral sur votre mode de paiement initial."]
      : messages[entry.template];
    let outcome = "failed";
    if (message && entry.email) {
      try {
        const response = await fetch("https://api.resend.com/emails",{
          method:"POST",
          headers:{
            Authorization:`Bearer ${key}`,"Content-Type":"application/json",
            "Idempotency-Key":`bikawo-family-${entry.id}`,
          },
          body:JSON.stringify({
            from,
            to:[live ? entry.email : testRecipient],
            subject:live ? message[0] : `[TEST] ${message[0]}`,
            text:[message[1], live && entry.planning ? `Planning confirmé (heure de Paris)\n${entry.planning}` : ""]
              .filter(Boolean).join("\n\n"),
          }),
          signal:AbortSignal.timeout(10_000),
        });
        outcome = response.ok ? "sent" : response.status === 429 || response.status >= 500 ? "pending" : "failed";
      } catch { outcome = "pending"; }
    }
    const result = await admin.rpc("finish_family_package_email",{p_id:entry.id,p_token:entry.lease_token,p_result:outcome});
    if (result.error || outcome === "pending") retry++;
    else if (outcome === "sent") sent++;
    else { failed++; console.error("Family package email permanently rejected", { id: entry.id, template: entry.template }); }
  }
  return Response.json({sent,retry,failed});
});
