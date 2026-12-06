import AccountPageShell,{accountCardClass,accountButtonClass,accountFieldClass,useAccountCopy} from "@/components/auth/AccountPageShell";
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Mail, ArrowLeft } from 'lucide-react';

const ResetPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const navigate = useNavigate();
  const copy=useAccountCopy();
  const { toast } = useToast();

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Vérifier l'existence de l'email via la fonction Edge
      const { data: existsResp } = await supabase.functions.invoke('check-email-exists', {
        body: { email }
      });

      if (!(existsResp as any)?.exists) {
        throw new Error('Aucun compte trouvé avec cet email');
      }

      const redirectUrl = `${window.location.origin}/update-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl,
      });

      if (error) throw error;

      setSent(true);
      toast({
        title: "Email envoyé ! 📧",
        description: "Vérifiez votre boîte de réception pour réinitialiser votre mot de passe.",
      });
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <AccountPageShell>
        <Card className={accountCardClass+" w-full text-center"}>
          <CardHeader className="space-y-4">
            <div className="flex justify-center">
              <Mail className="w-16 h-16 text-blue-500" />
            </div>
            <CardTitle className="text-2xl font-bold">
              {copy('Email envoyé !','Email sent!')}
            </CardTitle>
            <CardDescription className="text-base">
              {copy("Vérifiez votre boîte de réception pour l’adresse","Check the inbox for")} <strong>{email}</strong>
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-700">
                {copy("Vérifiez votre boîte de réception et suivez le lien pour créer un nouveau mot de passe.","Check your inbox and follow the link to choose a new password.")}
                <br />
                <br />
                {copy("Le lien est temporaire.","The link is temporary.")}
              </p>
            </div>

            <div className="space-y-2">
              <Button
                onClick={() => navigate('/auth')}
                className={accountButtonClass}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                {copy('Retour à la connexion','Back to sign in')}
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setSent(false);
                  setEmail('');
                }}
                className={accountButtonClass}
              >
                {copy('Renvoyer un email','Request another email')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </AccountPageShell>
    );
  }

  return (
    <AccountPageShell>
      <Card className={accountCardClass+" w-full"}>
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">
            {copy('Mot de passe oublié ?','Forgot your password?')}
          </CardTitle>
          <CardDescription className="text-center">
            {copy('Entrez votre email pour recevoir un lien de réinitialisation','Enter your email to request a reset link')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-2">
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="email"
                  autoComplete="email"
                  aria-label={copy("Adresse email","Email address")}
                  placeholder={copy("Votre email","Your email")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={accountFieldClass+" pl-10"}
                  required
                />
              </div>
            </div>

            <Button type="submit" className={accountButtonClass} disabled={loading}>
              {loading ? copy('Envoi…','Sending…') : copy('Demander un lien','Request a reset link')}
            </Button>

            <div className="text-center">
              <Button
                type="button"
                variant="link"
                className="text-sm text-muted-foreground"
                onClick={() => navigate('/auth')}
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                {copy('Retour à la connexion','Back to sign in')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      </AccountPageShell>
    );
};

export default ResetPassword;