import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Loader2, Home, Calendar, AlertCircle, RepeatIcon, Clock, RefreshCw, HelpCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { RecurringBookingOptions, defaultRecurringOptions, type RecurringOptions } from "@/components/booking/RecurringBookingOptions";
import { recurringBookingService } from "@/services/recurringBookingService";

const PaymentSuccess = () => {
  const { copy, locale } = usePublicCopy();
  const euros=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"});
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isVerifying, setIsVerifying] = useState(true);
  const [verificationData, setVerificationData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // R-SEL-18: proposer la récurrence après la 1ère réservation (clients connectés uniquement)
  const [userId, setUserId] = useState<string | null>(null);
  const [recurringOptions, setRecurringOptions] = useState<RecurringOptions>(defaultRecurringOptions());
  const [isSavingRecurrence, setIsSavingRecurrence] = useState(false);
  const [recurrenceSaved, setRecurrenceSaved] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const handleConfirmRecurrence = async () => {
    if (!userId) return;
    const firstService = verificationData?.services?.[0];
    const firstBooking = verificationData?.bookingIds?.[0];
    if (!firstService) return;

    setIsSavingRecurrence(true);
    try {
      await recurringBookingService.create({
        client_id: userId,
        origin_booking_id: firstBooking ?? null,
        service_name: firstService.serviceName,
        package_title: firstService.packageTitle,
        financial_category: firstService.financialCategory,
        urssaf_eligible: !!firstService.urssaf_eligible,
        price: firstService.price,
        frequency: recurringOptions.frequency,
        day_of_week: recurringOptions.frequency !== 'monthly' ? recurringOptions.dayOfWeek : null,
        prefer_same_provider: recurringOptions.preferSameProvider,
        address: verificationData?.clientInfo?.address || '',
        start_date: new Date().toISOString().split('T')[0],
        end_date: recurringOptions.endDate || null,
      });
      setRecurrenceSaved(true);
      toast({ title: "Récurrence activée", description: "Votre réservation récurrente a été enregistrée. Annulation possible sans frais avec 7 jours de préavis." });
    } catch (err: any) {
      toast({ title: "Erreur", description: err.message || "Impossible d'activer la récurrence", variant: "destructive" });
    } finally {
      setIsSavingRecurrence(false);
    }
  };

  useEffect(() => {
    const verifyPayment = async () => {
      const sessionId = searchParams.get("session_id");

      if (!sessionId) {
        setError("Session de paiement introuvable");
        setIsVerifying(false);
        return;
      }

      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("La vérification a expiré, veuillez rafraîchir la page")), 15000)
        );

        const { data: rawData, error: verifyError } = await Promise.race([
          supabase.functions.invoke('verify-payment', { body: { sessionId } }),
          timeoutPromise,
        ]) as Awaited<ReturnType<typeof supabase.functions.invoke>>;

        if (verifyError) {
          throw verifyError;
        }

        const data = rawData as Record<string, any>;

        if (!data || !data.success) {
          throw new Error(data?.error || "Erreur lors de la vérification du paiement");
        }

        setVerificationData(data);

        // Nettoyer le panier localStorage
        localStorage.removeItem('bikawo-cart');
        localStorage.removeItem('bikawo-cart-timestamp');
        localStorage.removeItem('bikawo-pending-booking');

        // Dispatcher l'événement de mise à jour du panier
        window.dispatchEvent(new Event('bikawo-cart-updated'));

        toast({
          title: copy("Paiement vérifié","Payment verified"),
          description: data.alreadyProcessed
            ? copy("Votre réservation est déjà enregistrée.","Your booking is already recorded.")
            : copy("Votre paiement a été vérifié. Consultez le suivi de votre réservation.","Your payment has been verified. Check your booking status."),
          duration: 6000,
        });

      } catch (err: any) {
        console.error('[PaymentSuccess] Erreur:', err);
        setError(err.message || "Une erreur est survenue");
        toast({
          title: copy("Vérification indisponible","Verification unavailable"),
          description: copy("Nous ne pouvons pas confirmer le résultat du paiement pour le moment.","We cannot confirm the payment result yet."),
          variant: "destructive",
        });
      } finally {
        setIsVerifying(false);
      }
    };

    verifyPayment();
  }, [searchParams, toast]);

  if (isVerifying || error || !verificationData) {
    const hasSession=Boolean(searchParams.get("session_id"));
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-background">
        <Helmet><title>{copy("Vérification du paiement | Bikawô","Payment verification | Bikawô")}</title><meta name="robots" content="noindex, nofollow"/></Helmet>
        <Navbar />
        <main data-clarity-mask="true" className="mx-auto flex min-h-[70vh] max-w-xl items-center px-4 pb-12 pt-24 sm:px-6 lg:pt-28">
          <Card className="w-full rounded-2xl border border-border shadow-sm">
            <CardContent className="p-5 text-center sm:p-8">
              <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary">
                {isVerifying?<Loader2 className="h-8 w-8 animate-spin" aria-hidden="true"/>:<AlertCircle className="h-8 w-8" aria-hidden="true"/>}
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Bikawô · {copy("Réservation","Booking")}</p>
              <div role={isVerifying?"status":"alert"}>
                <h1 className="mt-2 text-2xl font-bold">{isVerifying?copy("Paiement en cours de vérification","Checking your payment"):copy("Paiement non vérifié","Payment not verified")}</h1>
                <p className="mt-3 text-sm text-muted-foreground">{isVerifying?copy("Nous vérifions le résultat du paiement. Merci de patienter.","We are checking the payment result. Please wait."):hasSession?copy("Nous n’avons pas pu confirmer le résultat de votre paiement. Cela ne signifie pas qu’il a échoué.","We could not confirm the payment result. This does not mean it failed."):copy("Aucune référence de paiement n’a été fournie sur cette page.","No payment reference was provided on this page.")}</p>
              </div>
              {!isVerifying&&<>
                <p className="mt-4 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">{copy("Si vous avez effectué un paiement, vérifiez son état avant de recommencer afin d’éviter un double règlement.","If you made a payment, check its status before trying again to avoid paying twice.")}</p>
                <div className="mt-5 grid gap-2">
                  {hasSession&&<Button type="button" onClick={()=>window.location.reload()} className="min-h-12 rounded-xl"><RefreshCw className="mr-2 h-4 w-4" aria-hidden="true"/>{copy("Réessayer la vérification","Retry verification")}</Button>}
                  <Button variant="outline" onClick={()=>navigate("/contact")} className="min-h-12 rounded-xl"><HelpCircle className="mr-2 h-4 w-4" aria-hidden="true"/>{copy("Contacter Bikawô","Contact Bikawô")}</Button>
                  <Button variant="ghost" onClick={()=>navigate("/")} className="min-h-11 rounded-xl">{copy("Retour à l’accueil","Back to home")}</Button>
                </div>
              </>}
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  const {
    clientInfo,
    services,
    clientAmount,
    urssafEnabled,
    bookingIds,
    orderNumbers,
    alreadyProcessed,
  } = verificationData as Record<string, any>;

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-background">
      <Helmet>
        <title>{copy('Paiement confirmé | Bikawô','Payment confirmed | Bikawô')}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <Navbar />
      <main data-clarity-mask="true" className="px-4 pb-16 pt-24 sm:px-6 lg:pt-28">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* En-tête de succès */}
          <Card className="rounded-2xl border border-border bg-card shadow-sm">
            <CardContent className="pt-8 pb-8 text-center">
              <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-green-600/10 text-green-700 dark:text-green-400"><CheckCircle className="h-8 w-8" aria-hidden="true"/></div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Bikawô · {copy("Réservation à l’unité","Individual booking")}</p>
              <ol aria-label={copy("Étapes de réservation","Booking steps")} className="mt-4 grid grid-cols-3 gap-2 text-xs font-semibold sm:text-sm">
                <li className="rounded-xl border bg-muted/30 px-2 py-3">1 · {copy("Panier","Cart")}</li>
                <li className="rounded-xl border bg-muted/30 px-2 py-3">2 · {copy("Coordonnées et paiement","Details and payment")}</li>
                <li aria-current="step" className="rounded-xl bg-primary px-2 py-3 text-primary-foreground">3 · {copy("Confirmation","Confirmation")}</li>
              </ol>
              <h1 className="mt-5 text-2xl font-bold sm:text-3xl mb-2">
                {copy("Paiement vérifié","Payment verified")}
              </h1>
              <p className="text-lg text-muted-foreground mb-4">
                {alreadyProcessed
                  ? copy("Votre paiement a déjà été traité et votre réservation enregistrée.","Your payment has already been processed and your booking recorded.")
                  : copy("Votre paiement a été vérifié. Le suivi de votre réservation est disponible dans votre espace.","Your payment has been verified. You can track your booking in your account.")}
              </p>
              {clientAmount != null && Number.isFinite(Number(clientAmount)) && (
                <Badge className="bg-green-600 text-white text-base px-4 py-2">
                  {euros.format(Number(clientAmount))} · {copy("payé","paid")}
                </Badge>
              )}
              {urssafEnabled && (
                <p className="text-sm text-green-700 mt-3">
                  {copy("Paiement enregistré selon les conditions de cette réservation.","Payment recorded according to the booking conditions.")}
                </p>
              )}
            </CardContent>
          </Card>

          <section className="flex gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>
            <div><h2 className="font-semibold">{copy("Prochaine étape : suivre votre intervention","Next step: track your visit")}</h2><p className="mt-1 text-sm text-muted-foreground">{copy("Le paiement vérifié ne confirme pas à lui seul l’affectation d’un intervenant. Consultez le statut de votre réservation pour connaître son avancement.","A verified payment does not itself confirm provider assignment. Check your booking status for updates.")}</p></div>
          </section>

          {/* Informations client — absentes en cas d'alreadyProcessed */}
          {clientInfo && (
            <Card className="rounded-2xl border border-border shadow-sm">
              <CardHeader>
                <CardTitle>{copy('Vos informations','Your details')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 break-words">
                  <div>
                    <p className="text-sm text-muted-foreground">{copy('Nom complet','Full name')}</p>
                    <p className="font-medium">{clientInfo.firstName} {clientInfo.lastName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium">{clientInfo.email}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{copy('Téléphone','Phone')}</p>
                    <p className="font-medium">{clientInfo.phone}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{copy('Adresse','Address')}</p>
                    <p className="font-medium text-sm">{clientInfo.address}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Services réservés — absents en cas d'alreadyProcessed */}
          {Array.isArray(services) && services.length > 0 && (
            <Card className="rounded-2xl border border-border shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  {copy("Services réservés","Booked services")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {services.map((service: any, index: number) => {
                  const booking = service.customBooking || {};
                  const dateObj = booking.date ? new Date(booking.date) : null;
                  const dateLabel = dateObj && !isNaN(dateObj.getTime())
                    ? dateObj.toLocaleDateString(locale, {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })
                    : booking.date || "—";
                  return (
                    <div key={index} className="rounded-xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h3 className="font-semibold">{service.serviceName}</h3>
                          <p className="text-sm text-muted-foreground">{service.packageTitle}</p>
                        </div>
                        <Badge variant="secondary">{Number.isFinite(Number(service.price)*Number(service.quantity))?euros.format(Number(service.price)*Number(service.quantity)):"—"}</Badge>
                      </div>
                      <div className="text-sm space-y-1 text-muted-foreground">
                        <p>{copy("Date","Date")} : {dateLabel}</p>
                        {booking.startTime && <p>{copy("Horaire","Time")} : {booking.startTime}{booking.endTime ? ` - ${booking.endTime}` : ''}</p>}
                        {booking.hours && <p>{copy("Durée","Duration")} : {booking.hours} h</p>}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Numéros de réservation */}
          {bookingIds && bookingIds.length > 0 && (
            <Card className="border-primary/20">
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground mb-2">
                  {copy("Référence(s) de réservation","Booking reference(s)")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {bookingIds.map((id: string, index: number) => (
                    <Badge key={index} variant="outline" className="font-mono text-sm px-3 py-1">
                      {orderNumbers?.[index] || id.slice(0, 8)}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* R-SEL-18: proposer la récurrence après la 1ère réservation (clients connectés, non déjà traité) */}
          {userId && !alreadyProcessed && (
            <Card className="rounded-2xl border border-border shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <RepeatIcon className="w-5 h-5 text-primary" />
                  {copy("Réserver ce service régulièrement ?","Book this service regularly?")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {recurrenceSaved ? (
                  <p className="text-sm text-green-700">✅ Votre récurrence est activée. Annulation sans frais avec 7 jours de préavis.</p>
                ) : (
                  <>
                    <RecurringBookingOptions value={recurringOptions} onChange={setRecurringOptions} />
                    {recurringOptions.enabled && (
                      <Button onClick={handleConfirmRecurrence} disabled={isSavingRecurrence} className="w-full">
                        {isSavingRecurrence ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Activation...</> : "Activer la récurrence"}
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              onClick={() => navigate(userId?"/espace-personnel?tab=reservations":"/auth?redirect=/espace-personnel")}
              className="flex-1 min-h-12 rounded-xl"
              size="lg"
            >
              <Calendar className="w-4 h-4 mr-2" />
              {userId?copy("Voir mes réservations","View my bookings"):copy("Accéder à mon compte","Access my account")}
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate("/")}
              size="lg"
            >
              <Home className="w-4 h-4 mr-2" />
              {copy("Accueil","Home")}
            </Button>
          </div>
          <Button variant="outline" onClick={()=>navigate("/contact")} className="w-full min-h-11 rounded-xl"><HelpCircle className="mr-2 h-4 w-4" aria-hidden="true"/>{copy("Contacter Bikawô","Contact Bikawô")}</Button>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PaymentSuccess;
