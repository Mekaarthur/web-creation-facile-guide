import { AnnualTaxEstimate } from "@/components/checkout/AnnualTaxEstimate";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { trackIndividualIntent } from "@/components/TrackingManager";
import { canEstimateIndividual } from "@/utils/sapEstimate";
import AddressAutocomplete from "@/components/ui/AddressAutocomplete";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { profileService } from "@/services/profileService";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, Clock, MapPin, ShoppingCart, ArrowRight, Plus, AlertCircle, Info } from "lucide-react";
import { format, addDays, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { useBikawoCart } from "@/hooks/useBikawoCart";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useSecureForm } from "@/hooks/useSecureForm";
import { bookingSchema } from "@/lib/security-validation";
import { z } from "zod";
import { getBookingValidation, NIGHT_SERVICE_SLUGS } from "@/utils/workingHours";

interface BikaServiceBookingProps {
  isOpen: boolean;
  onClose: () => void;
  service: {
    name: string;
    description: string;
    price: number;
    category: string;
    options?: string[];
    financialCategory: string;
    urssaf_eligible: boolean;
    slug?: string;
    isForfait?: boolean;
  };
  packageTitle: string;
}

const BikaServiceBooking = ({ isOpen, onClose, service, packageTitle }: BikaServiceBookingProps) => {
  const navigate = useNavigate();
  const { copy, locale } = usePublicCopy();
  const money = (amount: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(amount);
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [showSuccessOptions, setShowSuccessOptions] = useState(false);
  const trackedSelection = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen) { trackedSelection.current = null; return; }
    if (service.slug && trackedSelection.current !== service.slug) {
      trackedSelection.current = service.slug;
      trackIndividualIntent("select_item", service.slug);
      trackIndividualIntent("view_item", service.slug);
    }
  }, [isOpen, service.slug]);

  // R-SEL-17: sous-services spéciaux avec règles dédiées
  const isAvailable24_7 = service.slug === "urgences-24-7";
  const isNightSlotOnly = service.slug === "gardes-de-nuit-urgence";
  const isUrgentDelay = service.slug === "courses-urgentes-nuit";
  const isNightService = !!service.slug && NIGHT_SERVICE_SLUGS.includes(service.slug);
  const isInNightWindow = (time: string) => {
    const h = parseInt(time.split(':')[0], 10);
    return h >= 20 || h < 8;
  };

  // R-SEL-11: pré-remplissage adresse depuis profil si connecté
  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const profile = await profileService.getProfile(user.id);
      if (profile?.address && !address) {
        setAddress(profile.address);
      }
    })();
  }, [isOpen]);

  // R-SEL-06 final: délai minimum géré par getBookingValidation (délai ouvré) — le calendrier autorise dès aujourd'hui
  const minBookingDate = startOfDay(new Date());
  const maxBookingDate = addDays(new Date(), 90);

  const { addToCart } = useBikawoCart();
  const { toast } = useToast();

  // Secure form validation
  const { handleSubmit: secureSubmit, isSubmitting, errors } = useSecureForm({
    schema: bookingSchema,
    onSubmit: async (validatedData) => {
      // Data is already validated by schema
      executeAddToCart(validatedData);
    },
    rateLimitKey: 'booking',
    rateLimitAction: 'add_to_cart'
  });

  // R-SEL-17: créneau restreint à la nuit (20h-8h) pour les gardes de nuit/urgence
  const availableTimeSlots = isNightSlotOnly
    ? ["20:00", "21:00", "22:00", "23:00", "00:00", "01:00", "02:00", "03:00", "04:00", "05:00", "06:00", "07:00", "08:00"]
    : ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];

  const calculateDuration = () => {
    if (!startTime || !endTime) return 0;
    const startHour = parseInt(startTime.split(':')[0]);
    const startMinutes = parseInt(startTime.split(':')[1]);
    const endHour = parseInt(endTime.split(':')[0]);
    const endMinutes = parseInt(endTime.split(':')[1]);
    let duration = (endHour + endMinutes/60) - (startHour + startMinutes/60);
    // R-SEL-17: créneau de nuit traversant minuit (ex: 22h-6h)
    if (isNightSlotOnly && duration <= 0) duration += 24;
    return duration;
  };

  // R-SEL-07: durée facturable (−30 min de pause si > 4h)
  // R-SRV-01: forfait → 1h fixe (jamais multiplié par les heures)
  const getBillableHours = () => {
    if (service.isForfait) return 1;
    const dur = calculateDuration();
    return dur > 4 ? dur - 0.5 : dur;
  };

  const getTotalPrice = () => {
    if (service.isForfait) return service.price;
    return getBillableHours() * service.price;
  };

  // R-SEL-06 final: validation générique (délai ouvré minimum) — non applicable aux services nuit/urgence (R-SEL-17)
  const genericBookingValidation = !isNightService && date && startTime
    ? getBookingValidation(date, startTime)
    : null;
  const duration = calculateDuration();
  const validDuration = duration >= 2 && duration <= 8 && startTime < endTime;
  const readyForCart = !!(date && startTime && endTime && address.trim() && /^\d{5}$/.test(postalCode) && validDuration && (!service.options?.length || selectedOption) && genericBookingValidation?.isValid !== false);
  const isUrgentSlot = isNightService ? false : (genericBookingValidation?.isUrgent ?? false);

  const handleAddToCart = () => {
    if (!date || !startTime || !endTime || !address || !postalCode) {
      toast({
        title: "Formulaire incomplet",
        description: "Veuillez remplir tous les champs requis, y compris le code postal",
        variant: "destructive",
      });
      return;
    }

    // R-SEL-06 final: délai minimum de selon getBookingValidation — exempté pour les services nuit/urgence
    if (!isNightService) {
      const validation = getBookingValidation(date, startTime);
      if (!validation.isValid) {
        toast({
          title: "Créneau indisponible",
          description: validation.errorMessage,
          variant: "destructive",
        });
        return;
      }
    }

    if (service.options && service.options.length > 0 && !selectedOption) {
      toast({
        title: "Prestation non sélectionnée",
        description: "Veuillez sélectionner une prestation parmi les options disponibles",
        variant: "destructive",
      });
      return;
    }

    if (startTime >= endTime) {
      toast({
        title: "Erreur d'horaires",
        description: "L'heure de fin doit être postérieure à l'heure de début",
        variant: "destructive",
      });
      return;
    }

    const duration = calculateDuration();
    if (duration < 2) {
      toast({
        title: "Durée insuffisante",
        description: "Durée minimum : 2 heures par service",
        variant: "destructive",
      });
      return;
    }

    // R-SEL-07: durée maximum 8h
    if (duration > 8) {
      toast({
        title: "Durée excessive",
        description: "Durée maximum : 8 heures par prestation",
        variant: "destructive",
      });
      return;
    }

    // R-SEL-17: créneau nuit obligatoire (20h-8h) pour les gardes de nuit/urgence
    if (isNightSlotOnly && (!isInNightWindow(startTime) || !isInNightWindow(endTime))) {
      toast({
        title: "Créneau invalide",
        description: "Ce service est disponible uniquement sur le créneau de nuit (20h-8h).",
        variant: "destructive",
      });
      return;
    }

    // R-SEL-17: courses urgentes de nuit — intervention dans les 2h suivant la commande
    if (isUrgentDelay && date.toDateString() === new Date().toDateString()) {
      const [h, m] = startTime.split(':').map(Number);
      const slotDate = new Date(date);
      slotDate.setHours(h, m, 0, 0);
      const diffHours = (slotDate.getTime() - Date.now()) / 3_600_000;
      if (diffHours > 2) {
        toast({
          title: "Délai dépassé",
          description: "Les courses urgentes de nuit doivent débuter dans les 2h suivant la commande.",
          variant: "destructive",
        });
        return;
      }
    }

    // Validate with secure form
    secureSubmit({
      date: date.toISOString(),
      startTime: startTime,
      address: address,
      postalCode: postalCode || "00000",
      notes: notes || undefined
    });
  };

  const executeAddToCart = (validatedData: z.infer<typeof bookingSchema>) => {
    const duration = calculateDuration();
    
    // Construire la description avec l'option sélectionnée
    const optionText = selectedOption ? ` - ${selectedOption}` : '';
    const description = `${format(date!, "dd/MM/yyyy", { locale: fr })} de ${startTime} à ${endTime} (${duration}h)${optionText}`;
    
    // Adapter au format BikawoCartItem
    addToCart({
      serviceName: service.name,
      serviceCategory: service.category as any,
      packageTitle: packageTitle,
      price: service.price,
      isForfait: service.isForfait,
      quantity: getBillableHours(), // R-SEL-07: heures facturables (−0.5h si > 4h)
      timeSlot: {
        date: date!,
        startTime: startTime,
        endTime: endTime
      },
      address: validatedData.address,
      postalCode: validatedData.postalCode,
      description: description,
      notes: validatedData.notes,
      financialCategory: service.financialCategory,
      urssaf_eligible: service.urssaf_eligible,
      slug: service.slug,
    });

    // Utiliser setTimeout pour éviter les updates pendant le render
    setTimeout(() => {
      toast({
        title: "✅ Service ajouté au panier",
        description: service.isForfait
          ? `${service.name} - forfait ${service.price.toFixed(2)}€`
          : `${service.name} - ${getBillableHours()}h pour ${getTotalPrice().toFixed(2)}€`,
        duration: 5000,
      });

      // Animer l'icône du panier
      const cartButton = document.querySelector('[data-cart-indicator]');
      if (cartButton) {
        cartButton.classList.add('animate-bounce');
        setTimeout(() => cartButton.classList.remove('animate-bounce'), 1000);
      }
    }, 0);

    // Montrer les options après ajout
    setShowSuccessOptions(true);
  };

  const handleAddAnother = () => {
    // Reset form pour ajouter un autre créneau
    setDate(undefined);
    setStartTime("");
    setEndTime("");
    setAddress("");
    setPostalCode("");
    setNotes("");
    setSelectedOption("");
    setShowSuccessOptions(false);
    toast({
      title: "Prêt pour un nouveau créneau",
      description: "Configurez votre prochain créneau",
    });
  };

  const handleGoToCart = () => {
    trackIndividualIntent("cart_open_requested", service.slug);
    onClose();
    navigate("/panier");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%_-_1rem)] max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl p-4 sm:p-6">
        <DialogHeader>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">BIKAWÔ · {copy("Services à l’unité", "Individual services")}</p>
          <DialogTitle className="text-xl sm:text-2xl pr-6">{service.name}</DialogTitle>
          <DialogDescription>
            {showSuccessOptions ? copy("Votre créneau est dans le panier.", "Your time slot is in the cart.") : copy("Organisons votre intervention, à votre rythme.", "Plan your service at your own pace.")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {showSuccessOptions ? (
            /* Options après ajout au panier */
            <div className="space-y-4 text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold">{copy("Créneau ajouté au panier !", "Time slot added to cart!")}</h3>
              <p className="text-muted-foreground">
                {service.name} · {service.isForfait ? copy("Forfait", "Fixed price") : getBillableHours() + " h"} · {money(getTotalPrice())}
              </p>
              
              <div className="flex flex-col gap-3 pt-4">
                <Button onClick={handleAddAnother} size="lg" variant="outline" className="w-full">
                  <Plus className="w-4 h-4 mr-2" />
                  {copy("Ajouter un autre créneau", "Add another time slot")}
                </Button>
                <Button onClick={handleGoToCart} size="lg" className="w-full bg-gradient-primary">
                  <ArrowRight className="w-4 h-4 mr-2" />
                  {copy("Voir mon panier", "View my cart")}
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Service Info — R-SEL-01: mention crédit d'impôt */}
              <div className="p-4 bg-muted/40 rounded-2xl space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-semibold">{service.name}</h4>
                    <p className="text-sm text-muted-foreground">{service.description}</p>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline" className="text-primary border-primary">
                      {money(service.price)}{service.isForfait ? copy(" / forfait", " / service") : "/h"}
                    </Badge>
                  </div>
                </div>
                {canEstimateIndividual(service) && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Info className="w-3 h-3 text-green-600 shrink-0" />
                    Crédit d’impôt annuel possible, sous conditions.
                  </p>
                )}
                {/* R-SEL-17: sous-services spéciaux */}
                {isAvailable24_7 && (
                  <p className="text-xs text-red-600 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    Disponible 24h/24, 7j/7 — majoration +50% incluse dans le tarif
                  </p>
                )}
                {isNightSlotOnly && (
                  <p className="text-xs text-indigo-600 font-medium flex items-center gap-1">
                    <Clock className="w-3 h-3 shrink-0" />
                    Créneau de nuit uniquement (20h-8h)
                  </p>
                )}
                {isUrgentDelay && (
                  <p className="text-xs text-amber-600 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    Intervention possible le jour même, dans un délai max de 2h
                  </p>
                )}
              </div>

              <h3 className="text-lg font-semibold">01 · {copy("Votre besoin", "Your needs")}</h3>
              {/* Sélection de la prestation (si options disponibles) */}
              {service.options && service.options.length > 0 && (
                <div className="space-y-3 p-4 border-2 border-primary/20 rounded-lg bg-primary/5">
                  <Label className="text-base font-semibold text-primary">
                    {copy("Prestation souhaitée * (1 seul choix)", "Choose one service *")}
                  </Label>
                  <p className="text-sm text-muted-foreground mb-3">
                    {copy("Sélectionnez une option.", "Select one option.")}
                  </p>
                  <div className="space-y-2">
                    {service.options.map((option) => (
                      <label 
                        key={option}
                        className={cn(
                          "flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all",
                          selectedOption === option 
                            ? "border-primary bg-primary/10" 
                            : "border-border hover:border-primary/50 hover:bg-muted/50"
                        )}
                      >
                        <input
                          type="radio"
                          name="service-option"
                          value={option}
                          checked={selectedOption === option}
                          onChange={(e) => setSelectedOption(e.target.value)}
                          className="mt-1"
                        />
                        <span className="text-sm flex-1">{option}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Formulaire simplifié - Un seul créneau */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">02 · {copy("Votre créneau", "Your time slot")}</h3>
                <p className="text-sm text-muted-foreground">{copy("Durée : 2 à 8 heures. Choisissez la date et les horaires qui vous conviennent.", "Duration: 2 to 8 hours. Choose your preferred date and time.")}</p>
                {!isNightService && <p className="text-sm text-muted-foreground">{copy("Réservez au moins 12 heures ouvrées à l’avance (9 h–18 h).", "Book at least 12 business hours ahead (9 am–6 pm).")}</p>}
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>{copy("Date *", "Date *")}</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !date && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {date ? format(date, "dd/MM/yyyy", { locale: fr }) : copy("Choisir une date", "Choose a date")}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={date}
                          onSelect={setDate}
                          disabled={(date) => date < minBookingDate || date > maxBookingDate}
                          fromDate={minBookingDate}
                          toDate={maxBookingDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="space-y-2">
                    <Label>{copy("Heure de début *", "Start time *")}</Label>
                    <Select value={startTime} onValueChange={setStartTime}>
                      <SelectTrigger>
                        <SelectValue placeholder={copy("Début", "Start")} />
                      </SelectTrigger>
                      <SelectContent>
                        {availableTimeSlots.map((time) => (
                          <SelectItem key={time} value={time}>{time}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>{copy("Heure de fin *", "End time *")}</Label>
                    <Select value={endTime} onValueChange={setEndTime}>
                      <SelectTrigger>
                        <SelectValue placeholder={copy("Fin", "End")} />
                      </SelectTrigger>
                      <SelectContent>
                        {availableTimeSlots.map((time) => (
                          <SelectItem key={time} value={time}>{time}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {genericBookingValidation?.isValid === false && <p role="alert" className="text-sm text-destructive">{genericBookingValidation.errorMessage}</p>}
                {startTime && endTime && !validDuration && <p role="alert" className="text-sm text-destructive">{copy("Choisissez une heure de fin après le début et une durée de 2 à 8 heures.", "Choose an end time after the start and a duration of 2 to 8 hours.")}</p>}
                {/* Aperçu durée et prix — R-SEL-03 décomposition tarifaire */}
                {date && startTime && endTime && validDuration && (
                  <div className="p-3 bg-primary/5 rounded-lg space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-primary" />
                        <span className="text-sm font-medium">
                          Durée : {calculateDuration()}h
                          {calculateDuration() > 4 && (
                            <span className="text-xs text-muted-foreground ml-1">(pause 30min incluse)</span>
                          )}
                        </span>
                        {isUrgentSlot && (
                          <Badge variant="outline" className="text-amber-600 border-amber-300 text-xs">
                            Créneau prioritaire
                          </Badge>
                        )}
                      </div>
                      <span className="text-lg font-bold text-primary">
                        {money(getTotalPrice())}
                      </span>
                    </div>
                    {/* R-SEL-07: notice pause si > 4h */}
                    {calculateDuration() > 4 && (
                      <p className="text-xs text-amber-700 flex items-center gap-1">
                        <Info className="w-3 h-3 shrink-0" />
                        Pause obligatoire de 30 min incluse — {getBillableHours()}h facturables ({calculateDuration()}h réservées)
                      </p>
                    )}
                    {canEstimateIndividual(service) && (
                      <p className="border-t pt-2 text-xs text-muted-foreground">
                        Le montant total est payable à la réservation. Crédit d’impôt annuel possible, sous conditions.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <h3 className="text-lg font-semibold">03 · {copy("Lieu et précisions", "Location and details")}</h3>
              {/* Address */}
              <div className="space-y-2">
                <Label htmlFor="address" className="flex items-center gap-2">
                  {copy("Adresse complète *", "Full address *")}
                </Label>
                <AddressAutocomplete showIcon={false}
                  id="address"
                  value={address}
                  onChange={(value) => {setAddress(value);setPostalCode("");}}
                  onSelect={selection=>setPostalCode(selection.postcode)}
                  placeholder="Ex: 15 rue de la Paix, 75001 Paris"
                />
                {errors.address && (
                  <p className="text-sm text-destructive">{errors.address}</p>
                )}
              </div>

              {/* Code postal + zone check */}
              <div className="space-y-2">
                <Label htmlFor="postalCode" className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {copy("Code postal d’intervention *", "Service postcode *")}
                </Label>
                <div className="flex gap-2 items-center">
                  <Input
                    id="postalCode"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
                    placeholder="Ex: 75001"
                    maxLength={5}
                    className="w-36"
                  />
                </div>
              </div>



              {/* Notes */}
              <div className="space-y-2">
                <Label htmlFor="notes">{copy("Notes supplémentaires (optionnel)", "Additional notes (optional)")}</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={copy("Informations utiles à l’intervention…", "Information useful for the visit…")}
                  rows={3}
                  maxLength={1000}
                />
                {errors.notes && (
                  <p className="text-sm text-destructive">{errors.notes}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {notes.length}/1000 · {copy("Évitez les informations sensibles (santé, codes d’accès).", "Avoid sensitive information (health details, access codes).")}
                </p>
              </div>
              <section className="space-y-3 rounded-2xl border p-4" aria-live="polite">
                <h3 className="text-lg font-semibold">04 · {copy("Votre récapitulatif", "Your summary")}</h3>
                {validDuration ? <>
                  <div className="flex justify-between gap-3 font-semibold"><span>{copy("Montant à régler", "Amount payable")}</span><span>{money(getTotalPrice())}</span></div>
                  {canEstimateIndividual(service) && <AnnualTaxEstimate totalCents={Math.round(getTotalPrice() * 100)} eligibleCents={Math.round(getTotalPrice() * 100)} />}
                </> : <p className="text-sm text-muted-foreground">{copy("Choisissez vos horaires pour calculer le montant.", "Choose your time slot to calculate the total.")}</p>}
                <p className="text-sm text-muted-foreground">{copy("Aucun paiement à cette étape. Vérifiez votre panier avant paiement. Bikawô recherchera ensuite un intervenant adapté.", "No payment at this step. Review your cart before paying. Bikawô will then look for a suitable provider.")}</p>
              </section>
            </>
          )}
        </div>

        {!showSuccessOptions && (
          <div className="space-y-3">
            <div className="flex gap-3">
              <Button variant="outline" onClick={onClose} className="flex-1">
                {copy("Annuler", "Cancel")}
              </Button>
              <Button
                onClick={handleAddToCart}
                className="flex-1 bg-gradient-primary"
                disabled={!readyForCart || isSubmitting}
              >
                {isSubmitting ? copy("Ajout en cours…", "Adding…") : (
                  <>
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    {copy("Ajouter au panier", "Add to cart")}
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default BikaServiceBooking;
