import AccountPageShell,{accountCardClass,accountButtonClass,accountFieldClass,useAccountCopy} from "@/components/auth/AccountPageShell";
import { packageReturnPath,getPackageSignupReturn,savePackageSignupReturn } from "@/utils/packageDraft";
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CheckCircle, XCircle, Loader, Mail, ArrowRight } from 'lucide-react';

const AuthComplete = () => {
  const [searchParams] = useSearchParams();
  const clientDestination=packageReturnPath(searchParams.get("redirect"))??getPackageSignupReturn()??"/dashboard-client";
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const navigate = useNavigate();
  const copy=useAccountCopy();
  const { toast } = useToast();

  const handleResend = async () => {
    try {
      setResending(true);
      const email = resendEmail.trim().toLowerCase();
      if (!email) {
        toast({ title: "Email requis", description: "Veuillez saisir votre adresse email.", variant: "destructive" });
        return;
      }
      const { data, error } = await supabase.functions.invoke('resend-confirmation-email', {
        body: { email }
      });
      if (error) throw error;
      setResendSuccess(true);
      toast({ title: "Email renvoyé ✅", description: "Vérifiez votre boîte mail pour le nouveau lien." });
    } catch (e: any) {
      console.error('Resend confirmation error:', e);
      toast({ title: "Échec de l'envoi", description: e.message || "Impossible de renvoyer l'email.", variant: "destructive" });
    } finally {
      setResending(false);
    }
  };
  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Lire paramètres d'URL (query + hash)
        const url = new URL(window.location.href);
        const error = searchParams.get('error') || undefined;
        const errorDescription = searchParams.get('error_description') || undefined;
        const type = searchParams.get('type') || undefined;

        // Extraire éventuels paramètres dans le hash (#)
        const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
        const hashError = hashParams.get('error');
        const hashErrorDescription = hashParams.get('error_description');
        const token = hashParams.get('access_token') || searchParams.get('token');

        if (error || hashError) {
          setStatus('error');
          setMessage(errorDescription || hashErrorDescription || 'Une erreur est survenue lors de la confirmation');
          return;
        }

        // Si pas de token, on vient probablement de s'inscrire → afficher message "vérifiez email"
        if (!token) {
          setStatus('success');
          setMessage('Inscription réussie ! Un email de confirmation vous a été envoyé.');
          return;
        }

        // Vérifier la session utilisateur (la confirmation crée souvent une session)
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          console.error('Erreur session:', sessionError);
          setStatus('error');
          setMessage('Erreur lors de la vérification de votre session');
          return;
        }

        if (session?.user) {
          setStatus('success');
          setMessage('Votre email a été confirmé avec succès !');

          toast({
            title: "Email confirmé ! 🎉",
            description: "Votre compte est maintenant activé. Bienvenue chez Bikawo !",
          });

          // Redirection automatique vers l'espace personnel
          setTimeout(() => {
            savePackageSignupReturn(null);
            navigate(clientDestination);
          }, 2500);
          return;
        }

        // Si pas de session, vérifier les paramètres d'URL pour confirmation manuelle
        const email = searchParams.get('email');
        const urlType = searchParams.get('type');

        if (email && urlType === 'signup') {
          setStatus('success');
          setMessage(`Votre email ${email} est maintenant confirmé. Vous pouvez vous connecter.`);

          toast({
            title: "Email confirmé ! ✅",
            description: "Votre compte est activé. Vous pouvez maintenant vous connecter.",
          });
          return;
        }

        // Cas par défaut
        setStatus('error');
        setMessage('Lien de confirmation invalide ou expiré');
      } catch (error: any) {
        console.error('Erreur lors de la confirmation:', error);
        setStatus('error');
        setMessage('Une erreur inattendue est survenue');
      }
    };

    handleAuthCallback();
  }, [searchParams, navigate, toast]);

  const getStatusIcon = () => {
    switch (status) {
      case 'loading':
        return <Loader className="w-16 h-16 text-blue-500 animate-spin" />;
      case 'success':
        return <CheckCircle className="w-16 h-16 text-green-500" />;
      case 'error':
        return <XCircle className="w-16 h-16 text-red-500" />;
    }
  };

  const getStatusTitle = () => {
    switch (status) {
      case 'loading':
        return copy('Confirmation en cours…','Confirming…');
      case 'success':
        return message.includes('envoyé') ? copy('Vérifiez vos emails !','Check your email!') : copy('Email confirmé !','Email confirmed!');
      case 'error':
        return copy('Erreur de confirmation','Confirmation error');
    }
  };

  return (
    <AccountPageShell>
      <Card className={accountCardClass+" w-full text-center"}>
        <CardHeader className="space-y-4">
          <div className="flex justify-center">
            {getStatusIcon()}
          </div>
          <CardTitle className="text-2xl font-bold">
            {getStatusTitle()}
          </CardTitle>
          <CardDescription className="text-base">
            {status==="error"?copy("Vérifiez le lien ou demandez un nouvel email.","Check the link or request a new email."):status==="loading"?copy("Vérification en cours.","Checking your confirmation."):message.includes("envoyé")?copy("Vérifiez votre boîte de réception.","Check your inbox."):copy("Consultez les prochaines étapes ci-dessous.","See the next steps below.")}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {status === 'success' && (
            <div className="space-y-4">
              {message.includes('envoyé') ? (
                // Cas: Inscription réussie, email envoyé
                <>
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <div className="flex items-center justify-center space-x-2 text-blue-700 mb-2">
                      <Mail className="w-5 h-5" />
                      <p className="font-medium">{copy('Vérifiez votre boîte mail','Check your inbox')}</p>
                    </div>
                    <p className="text-sm text-blue-600">
                      {copy("Un email de confirmation vous a été envoyé. Cliquez sur le lien dans l'email pour activer votre compte.",'A confirmation email was requested. Follow the link in your email to activate your account.')}
                    </p>
                  </div>

                  <Button
                    variant="outline"
                    onClick={() => navigate('/auth')}
                    className={accountButtonClass}
                  >
                    {copy('Retour à la connexion','Back to sign in')}
                  </Button>
                </>
              ) : (
                // Cas: Email confirmé avec succès
                <>
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <p className="text-sm text-green-700">
                      {copy('Vous allez être automatiquement redirigé vers votre espace personnel dans quelques secondes...','You will be redirected to your account shortly.')}
                    </p>
                  </div>

                  <Button
                    onClick={() => {savePackageSignupReturn(null);navigate(clientDestination);}}
                    className={accountButtonClass}
                  >
                    {copy('Accéder à mon espace personnel','Open my account')}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </>
              )}
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                <div className="flex items-center justify-center space-x-2 text-red-700">
                  <Mail className="w-4 h-4" />
                  <p className="text-sm">
                    {copy("Problème avec votre confirmation d'email",'Problem confirming your email')}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {copy('Le lien peut expirer ou etre utilise une seule fois. Renvoyez un nouveau lien :','The link may expire or be used only once. Request a new link:')}
                </p>
                <div className="flex gap-2">
                  <Input
                    type="email"
                    autoComplete="email"
                    aria-label={copy("Adresse email","Email address")}
                    placeholder={copy("Votre email","Your email")}
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                  />
                  <Button onClick={handleResend} disabled={resending}>
                    {resending ? copy('Envoi…','Sending…') : copy('Renvoyer le lien','Resend link')}
                  </Button>
                </div>
                {resendSuccess && (
                  <div className="bg-green-50 p-3 rounded-md border border-green-200 text-green-700 text-sm">
                    {copy('Nouveau lien envoye. Verifiez votre boite mail.','New link requested. Check your inbox.')}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Button
                  onClick={() => navigate('/auth')}
                  className={accountButtonClass}
                >
                  {copy('Retour a la connexion','Back to sign in')}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => navigate('/')}
                  className={accountButtonClass}
                >
                  {copy("Retour a l'accueil",'Back to home')}
                </Button>
              </div>
            </div>
          )}

          {status === 'loading' && (
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-700">
                {copy('Veuillez patienter pendant que nous vérifions votre email...','Please wait while we check your email…')}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
      </AccountPageShell>
    );
};

export default AuthComplete;