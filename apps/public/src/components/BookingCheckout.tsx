import {individualAnalyticsContext,rememberIndividualAnalytics} from "@/utils/individualFinancialAnalytics";
import {usePublicCopy} from "@/hooks/usePublicCopy";
import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CreditCard, ArrowLeft, Loader2, UserPlus, UserCheck, Star, ShieldCheck } from "lucide-react";
import { useBikawoCart } from "@/hooks/useBikawoCart";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { profileService } from "@/services/profileService";
import { bookingService } from "@/services/bookingService";
import { bookingCalendarDay, getBookingValidation, NIGHT_SERVICE_SLUGS } from "@/utils/workingHours";
import { cn } from "@/lib/utils";
import { CheckoutClientInfoCard, type ClientInfo } from "@/components/checkout/CheckoutClientInfoCard";
import { AnnualTaxEstimate } from "@/components/checkout/AnnualTaxEstimate";
import { individualEligibleCents } from "@/utils/sapEstimate";
import { CartSummaryItems } from "@/components/checkout/CartSummaryItems";

interface BookingCheckoutProps {
  onBack: () => void;
}

const BookingCheckout = ({ onBack }: BookingCheckoutProps) => {
  const {copy,locale}=usePublicCopy();
  const euros=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"});
  const { cartItems, getCartTotal, hasIncompatibleServices, getSeparatedBookingsCount } = useBikawoCart();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [isProcessing, setIsProcessing] = useState(false);
  const [authChecking,setAuthChecking]=useState(true);
  const submitting=useRef(false);
  const [isVisible, setIsVisible] = useState(false);
  const [clientInfo, setClientInfo] = useState<ClientInfo>({ firstName: '', lastName: '', email: '', phone: '', address: '' });
  // R-SEL-10: choix auth pour utilisateurs non-connectés ('pending' → choix affiché, 'guest' → continue sans compte)
  const [authChoice, setAuthChoice] = useState<'pending' | 'guest' | null>(null);

  useEffect(() => {
    setIsVisible(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          // R-SEL-11: pré-remplissage depuis profil si connecté
          const profile = await profileService.getProfile(user.id);
          setClientInfo({
            email: user.email || '',
            firstName: profile?.first_name || user.user_metadata?.first_name || '',
            lastName: profile?.last_name || user.user_metadata?.last_name || '',
            phone: profile?.phone || user.user_metadata?.phone || '',
            address: profile?.address || user.user_metadata?.address || '',
          });
          setAuthChoice(null); // connecté → pas de choix à afficher

        } else {
          setAuthChoice('pending'); // non-connecté → afficher le choix R-SEL-10
        }
      } catch (error) {
        console.error('[CHECKOUT] Error loading profile:', error);
        setAuthChoice('pending');
      } finally {
        setAuthChecking(false);
      }
    })();
  }, []);

  const validateForm = () => {
    const { firstName, lastName, email, phone, address } = clientInfo;
    const digits = phone.replace(/\D/g, '');
    const isFrWithPrefix = digits.startsWith('33') && digits.length === 11;
    const isFrTen = digits.length === 10;

    const missing: string[] = [];
    if (!firstName.trim()) missing.push('Prénom');
    if (!lastName.trim()) missing.push('Nom');
    if (!email.trim()) missing.push('Email');
    if (!phone) missing.push('Téléphone');
    if (!address.trim()) missing.push('Adresse');

    if (missing.length > 0) {
      toast({ title: 'Formulaire incomplet', description: `Veuillez renseigner: ${missing.join(', ')}`, variant: 'destructive' });
      const firstId = [['firstName', firstName.trim()], ['lastName', lastName.trim()], ['email', email.trim()], ['phone', phone], ['address', address.trim()]].find(([, v]) => !v)?.[0];
      if (firstId) {
        const el = document.getElementById(firstId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        (el as HTMLInputElement | null)?.focus();
      }
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast({ title: 'Email invalide', description: 'Veuillez saisir une adresse email valide', variant: 'destructive' });
      return false;
    }
    if (!(isFrTen || isFrWithPrefix)) {
      toast({ title: 'Téléphone invalide', description: 'Format accepté: 06XXXXXXXX ou +33 X XX XX XX XX', variant: 'destructive' });
      return false;
    }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (cartItems.some(item => { const d = new Date(item.timeSlot.date); d.setHours(0, 0, 0, 0); return d < today; })) {
      toast({ title: 'Dates invalides', description: 'Toutes les dates de réservation doivent être dans le futur', variant: 'destructive' });
      return false;
    }
    if (cartItems.some(item => item.quantity <= 0)) {
      toast({ title: 'Durées invalides', description: 'Toutes les durées doivent être supérieures à 0 heure', variant: 'destructive' });
      return false;
    }
    return true;
  };

  // R-SEL-12: vérifications avant création de la session Stripe
  const runPreflightChecks = async (): Promise<string | null> => {
    const cartTimestamp = localStorage.getItem('bikawo-cart-timestamp');
    if (cartTimestamp && Date.now() - parseInt(cartTimestamp, 10) > 30 * 60 * 1000) {
      return "Votre panier a expiré (plus de 30 minutes). Veuillez recommencer votre sélection.";
    }

    if (!getCartTotal() || getCartTotal() <= 0) {
      return "Le montant de la réservation doit être supérieur à 0€.";
    }

    // R-SEL-06 final: délai minimum de 5h ouvrées (8h-20h, 7j/7) — exempté pour les services nuit/urgence
    for (const item of cartItems) {
      const isNightService = !!item.slug && NIGHT_SERVICE_SLUGS.includes(item.slug);
      if (!isNightService) {
        const validation = getBookingValidation(new Date(item.timeSlot.date), item.timeSlot.startTime);
        if (!validation.isValid) {
          return validation.errorMessage || `Ce créneau n'est plus disponible pour "${item.serviceName}".`;
        }
      }
      if (!item.address?.trim()) {
        return `Adresse manquante pour "${item.serviceName}".`;
      }
    }

    const { data: { user } } = await supabase.auth.getUser();
    for (const item of cartItems) {
      try {
        const conflict = await bookingService.hasConflictingBooking({
          userId: user?.id,
          email: !user?.id ? clientInfo.email : undefined,
          bookingDate: bookingCalendarDay(new Date(item.timeSlot.date)),
          startTime: item.timeSlot.startTime,
          endTime: item.timeSlot.endTime,
        });
        if (conflict) {
          return `Vous avez déjà une réservation sur ce créneau pour "${item.serviceName}". Modifiez la date ou l'heure.`;
        }
      } catch {
        // vérification technique non bloquante
      }
    }

    return null;
  };

  const handleSubmitBooking = async () => {
    if (submitting.current || authChecking || authChoice==="pending") return;
    if (!validateForm()) return;
    submitting.current=true;
    setIsProcessing(true);

    try {
      const preflightError = await runPreflightChecks();
      if (preflightError) {
        toast({ title: copy("Vérification impossible","Unable to verify"), description: preflightError, variant: 'destructive' });
        submitting.current=false;
        setIsProcessing(false);
        return;
      }

      const services = cartItems.map(item => ({
        serviceName: item.serviceName, packageTitle: item.packageTitle, category: item.serviceCategory,
        price: item.price, quantity: item.quantity,
        financialCategory: item.financialCategory,
        urssaf_eligible: item.urssaf_eligible,
        slug: item.slug,
        customBooking: { date: bookingCalendarDay(new Date(item.timeSlot.date)), startTime: item.timeSlot.startTime, endTime: item.timeSlot.endTime, hours: item.quantity, notes: item.notes },
      }));

      // R-SEL-06 final: créneau < 10h ouvrées (ou service nuit/urgence) → alerte admin priorité
      const isUrgent = cartItems.some(item => {
        const isNightService = !!item.slug && NIGHT_SERVICE_SLUGS.includes(item.slug);
        if (isNightService) return true;
        return getBookingValidation(new Date(item.timeSlot.date), item.timeSlot.startTime).isUrgent;
      });

      const totalAmount = getCartTotal();
      const clientAmount = totalAmount;
      const cap = (v: string) => v.length > 490 ? v.substring(0, 490) : v;

      const analytics = individualAnalyticsContext();
      const { data: paymentData, error: paymentError } = await supabase.functions.invoke('create-payment', {
        body: {
          amount: clientAmount,
          ...(analytics?{analytics}:{}),
          description: `Réservation Bikawo - ${services.length} service(s)`,
          serviceName: cap(services.map(s => s.serviceName).join(', ')),
          guestEmail: clientInfo.email,
          metadata: {
            services: JSON.stringify(services.map(s => ({ n: s.serviceName, c: s.category, p: s.price, q: s.quantity, d: s.customBooking?.date, t: s.customBooking?.startTime, et: s.customBooking?.endTime, h: s.customBooking?.hours, fc: s.financialCategory, ue: s.urssaf_eligible ? 1 : 0, sl: s.slug }))),
            client_name: cap(`${clientInfo.firstName} ${clientInfo.lastName}`),
            client_email: cap(clientInfo.email), client_phone: cap(clientInfo.phone || ''),
            address: cap(clientInfo.address || ''),
            preferredDate: cartItems[0]?.timeSlot?.date ? bookingCalendarDay(new Date(cartItems[0].timeSlot.date)) : '',
            preferredTime: cartItems[0]?.timeSlot?.startTime || '',
            notes: cap(cartItems.map(item => item.notes).filter(Boolean).join('; ')),
            urssafEnabled: 'false', totalAmount: totalAmount.toString(),
            clientAmount: clientAmount.toString(), stateAmount: '0',
            is_urgent: isUrgent ? '1' : '0',
          },
        },
      });

      if (paymentError) {
        if ("context" in paymentError && paymentError.context instanceof Response) {
          const response = await paymentError.context.json().catch(() => null);
          if (typeof response?.error === "string") throw new Error(response.error);
        }
        throw paymentError;
      }
      if (!paymentData?.url) throw new Error('URL de paiement non reçue');

      localStorage.setItem('bikawo-pending-booking', JSON.stringify({ clientInfo, services, totalAmount, notes: cartItems.map(item => item.notes).filter(Boolean).join('; ') }));

      await rememberIndividualAnalytics(paymentData,analytics);
      window.location.assign(paymentData.url);
    } catch (error: any) {
      toast({ title: copy('Erreur','Error'), description: error?.message || copy('Une erreur est survenue lors de la création du paiement','Unable to prepare the payment'), variant: 'destructive' });
      submitting.current=false;
      setIsProcessing(false);
    }
  };

  const cartSummaryProps = {
    cartItems,
    hasIncompatibleServices: hasIncompatibleServices(),
    separatedBookingsCount: getSeparatedBookingsCount(),
    cartTotal: getCartTotal(),
  };

  const eligibleCents = individualEligibleCents(cartItems);
  const payableNow = getCartTotal();

  return (
    <div data-clarity-mask="true" className={cn('mx-auto max-w-6xl space-y-5 pb-28 transition-opacity duration-300 lg:pb-12', isVisible ? 'opacity-100' : 'opacity-0')}>
      <header className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
        <Button variant="ghost" onClick={onBack} disabled={isProcessing} className="mb-3 min-h-11 rounded-xl px-0 text-primary hover:bg-transparent hover:underline">
          <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true"/>{copy("Retour au panier","Back to cart")}
        </Button>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">{copy("Réservation à l’unité","Individual booking")} · Bikawô</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">{copy("Finaliser ma réservation","Complete my booking")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{copy("Vérifiez vos coordonnées et le montant avant de poursuivre vers Stripe.","Review your details and the amount before continuing to Stripe.")}</p>
        <ol aria-label={copy("Étapes de réservation","Booking steps")} className="mt-5 grid grid-cols-3 gap-2 text-xs font-semibold sm:text-sm">
          <li className="rounded-xl border border-border bg-muted/30 px-3 py-3 text-center">1 · {copy("Panier","Cart")}</li>
          <li aria-current="step" className="rounded-xl bg-primary px-3 py-3 text-center text-primary-foreground">2 · {copy("Coordonnées et paiement","Details and payment")}</li>
          <li className="rounded-xl border border-border px-3 py-3 text-center text-muted-foreground">3 · {copy("Confirmation","Confirmation")}</li>
        </ol>
      </header>
      {authChecking&&<p role="status" className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{copy("Vérification de votre session…","Checking your session…")}</p>}

      {/* Mobile summary */}
      <div className="lg:hidden animate-fade-in">
        <Card className="rounded-2xl border border-border shadow-sm">
          <CardHeader className="rounded-t-2xl bg-[#FAF7F2] p-4 dark:bg-muted/30 sm:p-6">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
              {copy("Récapitulatif de commande","Order summary")}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <CartSummaryItems {...cartSummaryProps} showAddress maxHeight="max-h-80" />
          </CardContent>
        </Card>
      </div>

      {/* R-SEL-10: choix compte vs guest pour utilisateurs non-connectés */}
      {!authChecking && authChoice === 'pending' && (
        <Card className="rounded-2xl border-primary/30 bg-card shadow-sm">
          <CardContent className="p-4 sm:p-6">
            <h2 className="text-base sm:text-lg font-semibold mb-1">{copy("Comment souhaitez-vous continuer ?","How would you like to continue?")}</h2>
            <p className="text-sm text-muted-foreground mb-4">{copy("Choisissez votre mode de paiement pour finaliser votre réservation.","Choose how to continue to complete your booking.")}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                onClick={() => navigate('/auth?redirect=/panier')}
                className="flex flex-col gap-2 p-4 rounded-xl border-2 border-primary bg-background hover:bg-primary/5 text-left transition-colors"
              >
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-primary" />
                  <span className="font-semibold text-primary">{copy("Créer un compte / se connecter","Create an account / sign in")}</span>
                  <Badge className="ml-auto text-xs">{copy("Recommandé","Recommended")}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{copy("Suivez vos réservations, accédez à vos factures et attestations fiscales.","Track bookings and access available invoices and tax statements.")}</p>
                <div className="flex items-center gap-1 text-xs text-green-600 font-medium">
                  <Star className="w-3 h-3" />
                  {copy("Parrainage, historique, espace personnel","Referrals, history, personal account")}
                </div>
              </button>
              <button
                onClick={() => setAuthChoice('guest')}
                className="flex flex-col gap-2 p-4 rounded-xl border-2 border-border hover:border-primary/50 hover:bg-muted/50 text-left transition-colors"
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-muted-foreground" />
                  <span className="font-semibold">{copy("Continuer sans compte","Continue as a guest")}</span>
                </div>
                <p className="text-xs text-muted-foreground">{copy("Payez rapidement. Vous recevrez un email pour créer votre mot de passe après la réservation.","Pay quickly. You will receive an email to create a password after booking.")}</p>
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Formulaire visible après choix OU si déjà connecté */}
      {!authChecking && (authChoice === 'guest' || authChoice === null) && (
      <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 space-y-4 sm:space-y-6 animate-fade-in" style={{ animationDelay: '100ms' }}>
          <CheckoutClientInfoCard clientInfo={clientInfo} onChange={setClientInfo} isProcessing={isProcessing} />
          <AnnualTaxEstimate totalCents={Math.round(payableNow*100)} eligibleCents={eligibleCents}/>
        </div>

        {/* Desktop summary */}
        <div className="hidden lg:block space-y-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
          <Card className="sticky top-24 rounded-2xl border border-border shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                {copy("Récapitulatif","Summary")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <CartSummaryItems {...cartSummaryProps} showAddress maxHeight="max-h-96" />

              {/* R-SEL-14: politique d'annulation visible avant paiement */}
              <div className="flex items-start gap-2 p-3 bg-muted/40 rounded-lg text-xs text-muted-foreground">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                <div className="space-y-0.5">
                  <p className="font-medium text-foreground">{copy("Politique d'annulation","Cancellation policy")}</p>
                  <p>{copy("Annulation gratuite jusqu'à 24h avant la prestation","Free cancellation up to 24 hours before the service")}</p>
                  <p>{copy("Entre 2h et 24h avant : 50% remboursé","Between 2 and 24 hours before: 50% refund")}</p>
                  <p>{copy("Moins de 2h avant : non remboursé","Less than 2 hours before: no refund")}</p>
                </div>
              </div>

              <Button onClick={handleSubmitBooking} className="w-full min-h-12 rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90" size="lg" disabled={isProcessing}>
                {isProcessing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{copy("Traitement en cours…","Processing…")}</> : <><CreditCard className="w-4 h-4 mr-2" />{copy("Confirmer et payer","Confirm and pay")} {euros.format(payableNow)}</>}
              </Button>
              <p className="text-xs text-muted-foreground text-center">{copy("Vous serez redirigé vers Stripe pour régler votre réservation.","You will be redirected to Stripe to pay for your booking.")}</p>
              {/* R-SEL-13: liens CGV + politique d'annulation */}
              <p className="text-xs text-muted-foreground text-center">
                {copy('En confirmant, vous acceptez nos','By confirming, you accept our')}{' '}
                <Link to="/cgu" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">{copy("CGV","Terms (French)")}</Link>
                {' '}{copy("et notre politique d’annulation.","and cancellation policy.")}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <section className="lg:hidden rounded-2xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold">{copy("Conditions de réservation","Booking terms")}</h2>
        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
          <p>{copy("Annulation gratuite jusqu'à 24h avant la prestation","Free cancellation up to 24 hours before the service")}</p>
          <p>{copy("Entre 2h et 24h avant : 50% remboursé","Between 2 and 24 hours before: 50% refund")}</p>
          <p>{copy("Moins de 2h avant : non remboursé","Less than 2 hours before: no refund")}</p>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{copy("En confirmant, vous acceptez nos","By confirming, you accept our")} <Link to="/cgu" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">{copy("CGV","Terms (French)")}</Link> {copy("et notre politique d’annulation.","and cancellation policy.")}</p>
      </section>

      {/* Mobile sticky CTA */}
      <div className="lg:hidden sticky bottom-0 left-0 right-0 p-3 bg-background/98 backdrop-blur-md border-t shadow-elegant z-50 safe-area-bottom">
        <div className="max-w-lg mx-auto space-y-2">
          <div className="flex justify-between items-center text-sm">
            <span className="font-medium">{copy("Total à payer","Total to pay")}</span>
            <div className="text-right">
              <div className="font-bold text-primary text-lg">{euros.format(payableNow)}</div>
            </div>
          </div>
          <Button onClick={handleSubmitBooking} className="w-full min-h-12 rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90" size="lg" disabled={isProcessing}>
            {isProcessing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{copy("Traitement…","Processing…")}</> : <><CreditCard className="w-4 h-4 mr-2" />{copy("Confirmer et payer","Confirm and pay")} {euros.format(payableNow)}</>}
          </Button>
          <p className="text-xs text-muted-foreground text-center">{copy("Vous serez redirigé vers Stripe.","You will be redirected to Stripe.")}</p>
          <p className="text-xs text-muted-foreground text-center">
            <Link to="/cgu" target="_blank" rel="noopener noreferrer" className="underline">{copy("CGV et politique d'annulation","Terms and cancellation policy (French)")}</Link>
          </p>
        </div>
      </div>
      </>
      )}
    </div>
  );
};

export default BookingCheckout;
