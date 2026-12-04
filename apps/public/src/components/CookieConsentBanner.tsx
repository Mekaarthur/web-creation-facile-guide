import {usePublicCopy} from "@/hooks/usePublicCopy";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useConsents } from "@/hooks/useGDPR";
import { useAuth } from "@/hooks/useAuth";

interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  clarity: boolean;
  marketing: boolean;
}

const CookieConsentBanner = () => {
  const {copy,isEnglish,locale}=usePublicCopy();
  const [showBanner, setShowBanner] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const { user } = useAuth();
  const { recordConsent } = useConsents();
  
  const [preferences, setPreferences] = useState<CookiePreferences>({
    necessary: true, // Always true
    analytics: false,
    clarity: false,
    marketing: false,
  });

  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem("cookie_consent") || "null");
      const date = new Date(localStorage.getItem("cookie_consent_date") || "");
      const threshold = new Date();
      threshold.setMonth(threshold.getMonth() - 6);
      if (!prefs || typeof prefs.analytics !== "boolean" || typeof prefs.marketing !== "boolean" || typeof prefs.clarity !== "boolean" ||
          !Number.isFinite(date.getTime()) || date < threshold || date > new Date()) {
        localStorage.removeItem("cookie_consent");
        localStorage.removeItem("cookie_consent_date");
        setShowBanner(true);
      }
    } catch {
      setShowBanner(true);
    }

    // Écouter l'événement pour ouvrir les paramètres de cookies
    const handleOpenSettings = () => {
      // Charger les préférences existantes depuis localStorage
      const existingConsent = localStorage.getItem("cookie_consent");
      if (existingConsent) {
        try {
          const savedPrefs = JSON.parse(existingConsent);
          setPreferences({
            necessary: true,
            analytics: savedPrefs.analytics === true,
            clarity: savedPrefs.clarity === true,
            marketing: savedPrefs.marketing || false,
          });
        } catch (e) {
          console.error('Erreur lors du chargement des préférences cookies:', e);
        }
      }
      setShowCustomize(true);
    };
    window.addEventListener('openCookieSettings', handleOpenSettings);
    
    return () => {
      window.removeEventListener('openCookieSettings', handleOpenSettings);
    };
  }, []);

  const saveConsent = async (prefs: CookiePreferences) => {
    localStorage.setItem("cookie_consent", JSON.stringify(prefs));
    localStorage.setItem("cookie_consent_date", new Date().toISOString());
    
    // Apply consent immediately, before any asynchronous persistence.
    window.dispatchEvent(new CustomEvent("cookieConsentUpdated", { detail: prefs }));
    if (!prefs.analytics) {
      for (const cookie of document.cookie.split(";")) {
        const name = cookie.split("=")[0].trim();
        if (name === "_ga" || name.startsWith("_ga_")) {
          document.cookie = name + "=; Max-Age=0; path=/; Secure";
          document.cookie = name + "=; Max-Age=0; path=/; domain=bikawo.com; Secure";
        }
      }
    }

    if (!prefs.clarity) {
      for (const name of ["_clck", "_clsk"]) {
        document.cookie = name + "=; Max-Age=0; path=/; Secure";
        document.cookie = name + "=; Max-Age=0; path=/; domain=bikawo.com; Secure";
      }
    }
    // Enregistrer les consentements en base de données si l'utilisateur est connecté
    if (user) {
      try {
        await recordConsent.mutateAsync({
          consentType: 'cookies',
          granted: prefs.necessary,
          version: '1.0',
        });
        
        await recordConsent.mutateAsync({
          consentType: 'analytics',
          granted: prefs.analytics,
          version: '1.0',
        });

        await recordConsent.mutateAsync({
          consentType: 'marketing',
          granted: prefs.marketing,
          version: '1.0',
        });
      } catch (error) {
        console.error('Erreur lors de l\'enregistrement du consentement:', error);
      }
    }
    
    setShowBanner(false);
    setShowCustomize(false);
  };

  const acceptAll = () => {
    saveConsent({
      necessary: true,
      analytics: true,
      clarity: true,
      marketing: true,
    });
  };

  const rejectAll = () => {
    saveConsent({
      necessary: true,
      analytics: false,
      clarity: false,
      marketing: false,
    });
  };

  const saveCustom = () => {
    saveConsent(preferences);
  };

  return (
    <>
      {/* Cookie banner compact - affiché seulement si showBanner est true */}
      {showBanner && (
        <div className="fixed bottom-3 md:bottom-4 left-3 right-3 md:left-4 md:max-w-sm z-[60] p-4 bg-card border border-border rounded-xl shadow-elegant animate-in slide-in-from-bottom">
          <p className="text-xs text-muted-foreground mb-3">
            {copy("Nous utilisons des cookies facultatifs pour mesurer l’audience (Google Analytics) et examiner les interactions sur certaines pages (Microsoft Clarity).","We use optional cookies for audience measurement (Google Analytics) and interaction analysis on selected pages (Microsoft Clarity).")}{' '}
            <Link to="/politique-cookies" className="underline hover:text-foreground">{copy("En savoir plus","Learn more")}</Link>
          </p>
          
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowCustomize(true)}
              className="text-xs text-muted-foreground hover:text-foreground px-2 min-h-11"
            >
              {copy("Personnaliser","Customise")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={rejectAll}
              className="text-xs text-muted-foreground hover:text-foreground px-2 min-h-11"
            >
              {copy("Refuser","Reject")}
            </Button>
            <Button
              size="sm"
              onClick={acceptAll}
              className="text-xs ml-auto min-h-11"
            >
              {copy("Accepter","Accept")}
            </Button>
          </div>
        </div>
      )}

      <Dialog open={showCustomize} onOpenChange={setShowCustomize}>
        <DialogContent className="sm:max-w-md max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{copy("Personnaliser mes choix de cookies","Customise cookie choices")}</DialogTitle>
            <DialogDescription>
              {copy("Choisissez les types de cookies que vous souhaitez autoriser","Choose which cookies to allow")}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="flex items-start space-x-3">
              <Checkbox
                checked={preferences.necessary}
                disabled
                className="mt-1"
              />
              <div className="flex-1">
                <label className="text-sm font-medium">
                  {copy("Cookies nécessaires","Essential cookies")}
                </label>
                <p className="text-xs text-muted-foreground mt-1">
                  {copy("Ces cookies sont essentiels au fonctionnement du site et ne peuvent pas être désactivés.","These cookies are essential for the website and cannot be switched off.")}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox
                checked={preferences.analytics}
                onCheckedChange={(checked) =>
                  setPreferences({ ...preferences, analytics: checked as boolean })
                }
                className="mt-1"
              />
              <div className="flex-1">
                <label className="text-sm font-medium">
                  {copy("Cookies analytiques","Analytics cookies")}
                </label>
                <p className="text-xs text-muted-foreground mt-1">
                  {copy("Nous permettent de mesurer l'audience et d'améliorer notre site.","Help us measure usage and improve the website.")}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox
                id="consent-clarity"
                checked={preferences.clarity}
                onCheckedChange={(checked) => setPreferences({ ...preferences, clarity: checked === true })}
                className="mt-1"
              />
              <div className="flex-1">
                <label htmlFor="consent-clarity" className="text-sm font-medium">
                  {copy("Analyse des interactions – Microsoft Clarity","Interaction analysis – Microsoft Clarity")}
                </label>
                <p className="text-xs text-muted-foreground mt-1">
                  {copy("Cartes de clics et enregistrements masqués sur les pages de catalogue et du magazine, hors réservation et paiement.","Click maps and masked recordings on catalogue and magazine pages, excluding booking and payment.")}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox
                checked={preferences.marketing}
                onCheckedChange={(checked) =>
                  setPreferences({ ...preferences, marketing: checked as boolean })
                }
                className="mt-1"
              />
              <div className="flex-1">
                <label className="text-sm font-medium">
                  {copy("Cookies marketing","Marketing cookies")}
                </label>
                <p className="text-xs text-muted-foreground mt-1">
                  {copy("Utilisés pour vous proposer des publicités personnalisées.","Used to offer personalised advertising.")}
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowCustomize(false)}>
              {copy("Annuler","Cancel")}
            </Button>
            <Button onClick={saveCustom}>
              {copy("Enregistrer mes choix","Save my choices")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CookieConsentBanner;
