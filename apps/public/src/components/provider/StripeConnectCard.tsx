import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { CreditCard, CheckCircle, Loader2, ExternalLink, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

interface StripeStatus {
  connected: boolean;
  onboarding_complete: boolean;
  charges_enabled?: boolean;
  payouts_enabled?: boolean;
}

interface StripeConnectResponse<T> {
  ok?: boolean;
  data?: T;
  error?: string;
}

interface StripeOnboardingData {
  url?: string;
  accountId?: string;
}

async function invokeStripeAction<T>(action: "check_status" | "create_account"): Promise<T> {
  const { data, error } = await supabase.functions.invoke("stripe-connect-onboarding", {
    body: { action },
  });
  if (error) throw error;
  const response = (data ?? null) as StripeConnectResponse<T> | null;
  if (response?.ok === false) throw new Error(response.error || "Erreur Stripe Connect");
  if (response?.ok === true) return response.data as T;
  return data as T;
}

async function fetchStripeStatus(): Promise<StripeStatus> {
  return invokeStripeAction<StripeStatus>("check_status");
}

const STATUS_KEY = ["stripe-connect-status"] as const;

export const StripeConnectCard = () => {
  const qc = useQueryClient();
  const [connecting, setConnecting] = useState(false);

  const { data: status, isLoading } = useQuery<StripeStatus>({
    queryKey: STATUS_KEY,
    queryFn: fetchStripeStatus,
    retry: false,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("stripe") === "success") {
      qc.invalidateQueries({ queryKey: STATUS_KEY });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [qc]);

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const connectData = await invokeStripeAction<StripeOnboardingData>("create_account");
      if (!connectData?.url) throw new Error("Lien Stripe introuvable");
      window.location.href = connectData.url;
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la connexion Stripe");
    } finally {
      setConnecting(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Compte de paiement - Stripe Connect
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {status?.onboarding_complete ? (
            <>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-medium">Compte connecté</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Votre compte est connecté. Bikawô traite les versements après validation administrative.
              </p>
              <div className="flex gap-2 flex-wrap">
                <Badge variant="default">
                  {status.payouts_enabled ? "Virements actifs" : "En cours d'activation"}
                </Badge>
              </div>
            </>
          ) : status?.connected ? (
            <>
              <p className="text-sm text-muted-foreground">
                Votre compte Stripe est créé mais l'inscription n'est pas terminée.
              </p>
              <Button onClick={handleConnect} disabled={connecting} size="sm">
                {connecting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <ExternalLink className="w-4 h-4 mr-2" />
                )}
                Finaliser l'inscription
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Connectez votre compte bancaire via Stripe pour recevoir vos paiements automatiquement après chaque mission.
              </p>
              <Button onClick={handleConnect} disabled={connecting}>
                {connecting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4 mr-2" />
                )}
                Configurer mes paiements
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarClock className="w-5 h-5" />
            Fréquence de versement
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm font-medium">Hebdomadaire — calendrier défini par Bikawô</p>
          <p className="text-sm text-muted-foreground">Les prestations réalisées et validées des semaines closes sont regroupées pour contrôle administratif. Le versement n’est pas automatique et sa date dépend du contrôle et du mode de paiement.</p>
        </CardContent>
      </Card>
    </div>
  );
};
