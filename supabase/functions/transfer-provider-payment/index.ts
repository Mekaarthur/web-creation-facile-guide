import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

import { corsHeaders } from "../_shared/cors.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Verify admin
    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await supabaseClient.auth.getUser(token);

    if (!user) throw new Error("Not authenticated");

    const { data: isAdmin } = await supabaseClient.rpc("has_role", {
      _user_id: user.id,
      _role: "admin",
    });

    if (!isAdmin) throw new Error("Admin access required");

    const { action, transactionId, transactionIds } = await req.json();

    if (action === "transfer_single") {
      const result = await processTransfer(stripe, supabaseClient, transactionId);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "transfer_bulk") {
      const ids = transactionIds as string[];
      const results = [];
      let successCount = 0;
      let failCount = 0;
      let totalAmount = 0;

      for (const id of ids) {
        try {
          const result = await processTransfer(stripe, supabaseClient, id);
          results.push({ id, ...result });
          if (result.success) {
            successCount++;
            totalAmount += result.amount || 0;
          } else {
            failCount++;
          }
        } catch (e) {
          results.push({ id, success: false, error: e.message });
          failCount++;
        }
      }

      return new Response(JSON.stringify({
        success: true,
        successCount,
        failCount,
        totalAmount,
        results,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Traiter automatiquement toutes les transactions en attente de virement
    if (action === "process_pending_payouts") {
      const { data: pending, error: pendingError } = await supabaseClient
        .from("financial_transactions")
        .select("id")
        .eq("payment_status", "ready_for_payout");

      if (pendingError) throw pendingError;

      const ids = (pending || []).map((t: any) => t.id);
      console.log(`[TRANSFER] process_pending_payouts : ${ids.length} transaction(s) à traiter`);

      const results: any[] = [];
      let successCount = 0;
      let failCount = 0;
      let totalAmount = 0;

      for (const id of ids) {
        try {
          const result = await processTransfer(stripe, supabaseClient, id);
          results.push({ id, ...result });
          if (result.success) {
            successCount++;
            totalAmount += result.amount || 0;
          } else {
            failCount++;
          }
        } catch (e: any) {
          results.push({ id, success: false, error: e.message });
          failCount++;
        }
      }

      return new Response(JSON.stringify({
        success: true,
        processed: ids.length,
        successCount,
        failCount,
        totalAmount,
        results,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "mark_manual_paid") {
      const { error } = await supabaseClient.rpc("claim_provider_payout", {
        p_transaction: transactionId, p_manual: true,
      });

      if (error) throw error;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    throw new Error("Invalid action");

  } catch (error) {
    console.error("Transfer error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

async function processTransfer(stripe: any, supabase: any, transactionId: string) {
  // Get transaction with provider info
  const { data: transaction, error } = await supabase
    .from("financial_transactions")
    .select("*, provider:providers(id, stripe_account_id, stripe_onboarding_complete, business_name, user_id)")
    .eq("id", transactionId)
    .single();

  if (error || !transaction) {
    return { success: false, error: "Transaction not found" };
  }

  if (transaction.payment_status === "provider_paid" || transaction.provider_paid_at) {
    return { success: false, error: "Already paid" };
  }

  const { data: mission, error: missionError } = await supabase.from("bookings")
    .select("status,provider_id").eq("id", transaction.booking_id).maybeSingle();
  if (missionError || mission?.status !== "completed" || !mission.provider_id ||
      mission.provider_id !== transaction.provider_id || !transaction.client_paid_at ||
      !["client_paid","paid","completed","ready_for_payout","needs_stripe_setup"].includes(transaction.payment_status)) {
    return { success: false, error: "Mission non payable" };
  }

  const provider = (transaction as any).provider;

  if (!provider?.stripe_account_id || !provider?.stripe_onboarding_complete) {
    const providerName = provider?.business_name || 'Prestataire inconnu';

    // Notifier l'admin et le prestataire
    await supabase.functions.invoke('create-admin-notification', {
      body: {
        type: 'payment',
        title: '⚠️ Virement impossible — Stripe Connect non configuré',
        message: `Le prestataire "${providerName}" n'a pas finalisé son inscription Stripe Connect. Le virement de la transaction ${transactionId} est bloqué. Contactez le prestataire pour qu'il configure son compte.`,
        data: {
          transaction_id: transactionId,
          provider_id:    provider?.id,
          provider_name:  providerName,
        },
        priority: 'high',
      },
    }).catch(() => {}); // non-bloquant

    // Marquer la transaction avec un statut explicite
    await supabase
      .from('financial_transactions')
      .update({ payment_status: 'needs_stripe_setup' })
      .eq('id', transactionId)
      .is('provider_paid_at', null)
      .is('payout_started_at', null)
      .catch(() => {});

    return {
      success: false,
      error: `${providerName} n'a pas de compte Stripe Connect — notification envoyée à l'admin`,
    };
  }

  const { data: claim, error: claimError } = await supabase.rpc("claim_provider_payout", {
    p_transaction: transactionId, p_manual: false,
  });
  if (claimError) return { success: false, error: claimError.message };

  if (claim?.provider_id !== provider.id) return { success: false, error: "Prestataire modifié, virement à vérifier" };
  const amountInCents = Math.round(Number(claim.amount) * 100);
  if (!Number.isSafeInteger(amountInCents) || amountInCents<=0) throw new Error("Montant invalide");

  // Create transfer to connected account
  const transfer = await stripe.transfers.create({
    amount: amountInCents,
    currency: "eur",
    destination: provider.stripe_account_id,
    description: `Paiement mission - Transaction ${transactionId}`,
    metadata: {
      transaction_id: transactionId,
      booking_id: transaction.booking_id,
      provider_id: provider.id,
    },
  }, { idempotencyKey: `bikawo-provider-payout-${transactionId}` });

  console.log("Transfer created:", transfer.id);

  const { error: finishError } = await supabase.rpc("finish_provider_payout", {
    p_transaction: transactionId, p_transfer: transfer.id,
  });
  if (finishError) throw finishError;

  // Email prestataire — best-effort, non-bloquant (R15)
  try {
    if (provider.user_id) {
      const { data: provProfile } = await supabase
        .from('profiles')
        .select('email, first_name, last_name')
        .eq('user_id', provider.user_id)
        .maybeSingle();

      if (provProfile?.email) {
        let bookingDetails: any = null;
        if (transaction.booking_id) {
          const { data: bk } = await supabase
            .from('bookings')
            .select('booking_date, custom_duration, start_time, end_time, services:service_id(name)')
            .eq('id', transaction.booking_id)
            .maybeSingle();
          bookingDetails = bk;
        }

        await supabase.functions.invoke('send-transactional-email', {
          body: {
            type: 'provider_payment',
            recipientEmail: provProfile.email,
            recipientName: provider.business_name || `${provProfile.first_name || ''} ${provProfile.last_name || ''}`.trim(),
            data: {
              providerName: provider.business_name || provProfile.first_name || 'Prestataire',
              serviceName:  (bookingDetails?.services as any)?.name || 'Service à domicile',
              missionDate:  bookingDetails?.booking_date
                ? new Date(bookingDetails.booking_date).toLocaleDateString('fr-FR')
                : new Date().toLocaleDateString('fr-FR'),
              hoursWorked:  bookingDetails?.custom_duration
                ?? (bookingDetails?.start_time && bookingDetails?.end_time
                    ? `${bookingDetails.start_time}–${bookingDetails.end_time}`
                    : 'N/A'),
              grossAmount:  amountInCents / 100,
              netAmount:    amountInCents / 100,
              paymentDate:  new Date().toLocaleDateString('fr-FR'),
              invoiceLink:  null,
            },
          },
        });
        console.log('Email provider_payment envoyé à', provProfile.email);
      }
    }
  } catch (emailErr) {
    console.warn('Email provider_payment non-bloquant:', emailErr);
  }

  return {
    success: true,
    transferId: transfer.id,
    amount: amountInCents / 100,
    provider: provider.business_name,
  };
}
