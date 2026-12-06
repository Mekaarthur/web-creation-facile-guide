import AccountPageShell,{accountCardClass,accountButtonClass,accountFieldClass,useAccountCopy} from "@/components/auth/AccountPageShell";
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Lock, Eye, EyeOff, CheckCircle, XCircle } from 'lucide-react';

const UpdatePassword = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validToken, setValidToken] = useState<boolean | null>(null);
  const navigate = useNavigate();
  const copy=useAccountCopy();
  const { toast } = useToast();

  useEffect(() => {
    // Listen for the PASSWORD_RECOVERY event from Supabase
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth event on UpdatePassword:', event);
      if (event === 'PASSWORD_RECOVERY') {
        // Supabase has successfully exchanged the recovery token
        setValidToken(true);
      }
    });

    // Also check if we already have a session (e.g., user refreshed the page after token exchange)
    const checkExistingSession = async () => {
      // Give Supabase a moment to process hash fragments
      await new Promise(resolve => setTimeout(resolve, 1000));

      const { data: { session } } = await supabase.auth.getSession();

      // If we still don't know the token status after waiting
      if (validToken === null) {
        if (session) {
          // We have a session - check if there's a recovery indicator in the URL
          const hash = window.location.hash;
          const params = new URLSearchParams(hash.replace('#', ''));
          const type = params.get('type');

          if (type === 'recovery' || session) {
            setValidToken(true);
          }
        } else {
          // No session and no recovery event - invalid link
          setValidToken(false);
        }
      }
    };

    checkExistingSession();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const isPasswordValid = hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;
  const doPasswordsMatch = password === confirmPassword && password.length > 0;

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isPasswordValid) {
      toast({
        title: "Mot de passe non conforme",
        description: "Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial",
        variant: "destructive",
      });
      return;
    }

    if (!doPasswordsMatch) {
      toast({
        title: "Les mots de passe ne correspondent pas",
        description: "Vérifiez que les deux mots de passe sont identiques",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: password
      });

      if (error) throw error;

      toast({
        title: "Mot de passe mis à jour ! 🎉",
        description: "Votre mot de passe a été modifié avec succès. Vous allez être redirigé...",
      });

      setTimeout(() => {
        navigate('/espace-personnel');
      }, 2000);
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

  if (validToken === null) {
    return (
      <AccountPageShell>
        <Card className={accountCardClass+" w-full text-center"}>
          <CardContent className="pt-6">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">{copy('Vérification du lien...','Checking the link…')}</p>
          </CardContent>
        </Card>
      </AccountPageShell>
    );
  }

  if (validToken === false) {
    return (
      <AccountPageShell>
        <Card className={accountCardClass+" w-full text-center"}>
          <CardHeader className="space-y-4">
            <div className="flex justify-center">
              <XCircle className="w-16 h-16 text-red-500" />
            </div>
            <CardTitle className="text-2xl font-bold">
              {copy('Lien invalide','Invalid link')}
            </CardTitle>
            <CardDescription className="text-base">
              {copy('Ce lien de réinitialisation est invalide ou a expiré','This reset link is invalid or expired')}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
              <p className="text-sm text-red-700">
                {copy("Les liens de réinitialisation sont temporaires.","Password reset links are temporary.")}
                <br />
                {copy('Veuillez faire une nouvelle demande.','Please make a new request.')}
              </p>
            </div>

            <div className="space-y-2">
              <Button
                onClick={() => navigate('/reset-password')}
                className={accountButtonClass}
              >
                {copy('Nouvelle demande de réinitialisation','Request a new reset link')}
              </Button>

              <Button
                variant="outline"
                onClick={() => navigate('/auth')}
                className={accountButtonClass}
              >
                {copy('Retour à la connexion','Back to sign in')}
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
            {copy('Nouveau mot de passe','New password')}
          </CardTitle>
          <CardDescription className="text-center">
            {copy('Choisissez un mot de passe sécurisé pour votre compte','Choose a secure password for your account')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="space-y-2">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  aria-label={copy("Nouveau mot de passe","New password")}
                  placeholder={copy("Nouveau mot de passe","New password")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={accountFieldClass+" pl-10 pr-10"}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword?copy("Masquer le mot de passe","Hide password"):copy("Afficher le mot de passe","Show password")}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
              </div>
              <div className="space-y-1">
                {[
                  { check: hasMinLength, label: copy('Au moins 8 caractères','At least 8 characters') },
                  { check: hasUppercase, label: copy('Une lettre majuscule','One uppercase letter') },
                  { check: hasLowercase, label: copy('Une lettre minuscule','One lowercase letter') },
                  { check: hasNumber, label: copy('Un chiffre','One number') },
                  { check: hasSpecial, label: copy('Un caractère spécial (!@#$%...)','One special character') },
                ].map(({ check, label }) => (
                  <div key={label} className="flex items-center space-x-2 text-sm">
                    {check ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                    <span className={check ? "text-green-700" : "text-red-700"}>
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  aria-label={copy("Confirmer le mot de passe","Confirm password")}
                  placeholder={copy("Confirmer le mot de passe","Confirm password")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={accountFieldClass+" pl-10 pr-10"}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword?copy("Masquer le mot de passe","Hide password"):copy("Afficher le mot de passe","Show password")}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
              </div>
              {confirmPassword && (
                <div className="flex items-center space-x-2 text-sm">
                  {doPasswordsMatch ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500" />
                  )}
                  <span className={doPasswordsMatch ? "text-green-700" : "text-red-700"}>
                    {copy('Les mots de passe correspondent','Passwords match')}
                  </span>
                </div>
              )}
            </div>

            <Button
              type="submit"
              className={accountButtonClass}
              disabled={loading || !isPasswordValid || !doPasswordsMatch}
            >
              {loading ? copy('Mise à jour…','Updating…') : copy('Mettre à jour le mot de passe','Update password')}
            </Button>
          </form>
        </CardContent>
      </Card>
      </AccountPageShell>
    );
};

export default UpdatePassword;
