import {accountButtonClass,accountFieldClass,useAccountCopy} from "@/components/auth/AccountPageShell";
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { checkEmailExists, mapAuthError } from '@/lib/authUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useSecureForm } from '@/hooks/useSecureForm';
import { signupSchema, emailSchema, passwordSchema, nameSchema, type SignupData } from '@/lib/security-validation';
import { z } from 'zod';
import { Eye, EyeOff, Mail, Lock, User, AlertCircle, Shield } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

// Schéma de login (sans validation du nom)
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Mot de passe requis'), // Pas de validation stricte pour login
});

type LoginData = z.infer<typeof loginSchema>;
type UserType = 'client' | 'prestataire' | 'admin';

interface SecureAuthFormProps {
  mode: 'login' | 'signup';
  userType: UserType | null;
  onSuccess?: () => void;
}

export const SecureAuthForm = ({ mode, userType, onSuccess }: SecureAuthFormProps) => {
  const copy=useAccountCopy();
  const [showPassword, setShowPassword] = useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // ========== SIGNUP FORM ==========
  const signupForm = useForm<SignupData>({
    resolver: zodResolver(signupSchema),
    mode: 'onChange',
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      acceptTerms: false,
    },
  });

  const { handleSubmit: handleSignupSubmit, isSubmitting: isSignupSubmitting, errors: signupErrors } = useSecureForm({
    schema: signupSchema,
    onSubmit: async (validatedData) => {
      const emailCheck = await checkEmailExists(validatedData.email);
      if (emailCheck.exists) throw new Error('Cet email est déjà utilisé');

      const redirectUrl = `${window.location.origin}/auth/complete`;

      const { data: authData, error } = await supabase.auth.signUp({
        email: validatedData.email,
        password: validatedData.password,
        options: {
          data: {
            full_name: `${validatedData.firstName} ${validatedData.lastName}`,
            first_name: validatedData.firstName,
            last_name: validatedData.lastName,
            user_type: userType,
          },
          emailRedirectTo: redirectUrl
        },
      });

      if (error) {
        console.error('Signup error:', error);
        if (error.message.includes('already') || error.message.includes('exists')) {
          throw new Error('Cet email est déjà utilisé. Veuillez vous connecter ou utiliser une autre adresse.');
        }
        if (error.message.includes('password')) {
          throw new Error('Le mot de passe ne respecte pas les critères de sécurité requis.');
        }
        if (error.message.includes('email')) {
          throw new Error('Format d\'email invalide. Veuillez vérifier votre adresse.');
        }
        throw new Error(error.message || 'Une erreur est survenue lors de l\'inscription. Veuillez réessayer.');
      }

      if (authData.user && Array.isArray((authData.user as any).identities) && (authData.user as any).identities.length === 0) {
        throw new Error('Cet email est déjà utilisé');
      }

      // Si inscription prestataire, créer automatiquement l'entrée provider
      if (userType === 'prestataire' && authData.user) {
        try {
          await supabase.functions.invoke('create-provider-profile', {
            body: { userId: authData.user.id }
          });
        } catch (providerError) {
          console.error('Erreur création profil prestataire:', providerError);
        }
      }

      toast({
        title: "Inscription réussie ! 🎉",
        description: "Un email de confirmation a été envoyé. Vérifiez votre boîte mail.",
      });

      // Reset form
      signupForm.reset();

      // Redirection vers la page de confirmation
      navigate('/auth/complete');

      if (onSuccess) {
        onSuccess();
      }
    },
    rateLimitKey: signupForm.watch('email') || 'anonymous',
    rateLimitAction: 'signup'
  });

  // ========== LOGIN FORM ==========
  const loginForm = useForm<LoginData>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const { handleSubmit: handleLoginSubmit, isSubmitting: isLoginSubmitting, errors: loginErrors } = useSecureForm({
    schema: loginSchema,
    onSubmit: async (validatedData) => {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: validatedData.email,
        password: validatedData.password,
      });

      if (error) {
        console.error('Login error:', error);
        if (error.message.includes('Email not confirmed')) setUnconfirmedEmail(validatedData.email);
        throw mapAuthError(error);
      }

      // Vérifier si l'email est confirmé
      if (!authData.user?.email_confirmed_at) {
        setUnconfirmedEmail(validatedData.email);
        throw new Error('Votre email n\'est pas encore confirmé. Vérifiez votre boîte mail (y compris les spams) ou cliquez sur "Renvoyer l\'email de confirmation" ci-dessous.');
      }

      // Déterminer le rôle et le statut prestataire en lecture directe (RLS)
      let actualRole: 'admin' | 'user' = 'user';
      let isProvider = false;

      try {
        const { data: adminRow } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', authData.user?.id)
          .eq('role', 'admin')
          .maybeSingle();
        if (adminRow?.role === 'admin') actualRole = 'admin';
      } catch (e) {
        console.warn('admin role check error:', e);
      }

      try {
        const { data: providerRow } = await supabase
          .from('providers')
          .select('is_verified')
          .eq('user_id', authData.user?.id)
          .maybeSingle();
        if (providerRow?.is_verified) isProvider = true;
      } catch (e) {
        console.warn('provider check error:', e);
      }

      toast({
        title: "Connexion réussie",
        description: "Bienvenue !",
      });

      // Attendre que le listener onAuthStateChange se déclenche et mette à jour le contexte
      await new Promise(resolve => setTimeout(resolve, 300));

      // Redirection priorisant le choix explicite de l'utilisateur
      let destination = '';
      if (userType === 'prestataire') {
        // Toujours respecter le choix prestataire, même si l'utilisateur a aussi un rôle admin
        destination = '/espace-prestataire';
      } else if (userType === 'client') {
        destination = '/espace-personnel';
      } else if (userType === 'admin') {
        destination = '/admin';
      } else if (actualRole === 'admin') {
        destination = '/admin';
      } else if (isProvider) {
        destination = '/espace-prestataire';
      } else {
        destination = '/espace-personnel';
      }

      // Honor ?redirect= param — relative paths only (prevents open redirect)
      const redirectParam = searchParams.get('redirect');
      const safeRedirect = redirectParam && /^[\w-][\w/-]*$/.test(redirectParam)
        ? '/' + redirectParam.replace(/^\/+/, '')
        : null;
      navigate(safeRedirect || destination);

      if (onSuccess) {
        onSuccess();
      }
    },
    rateLimitKey: loginForm.watch('email') || 'anonymous',
    rateLimitAction: 'login'
  });

  // Fonction pour renvoyer l'email de confirmation
  const handleResendConfirmation = async () => {
    if (!unconfirmedEmail) return;

    setIsResendingEmail(true);
    try {
      const { error } = await supabase.functions.invoke('resend-confirmation-email', {
        body: { email: unconfirmedEmail }
      });

      if (error) {
        throw error;
      }

      toast({
        title: "Email renvoyé ! 📧",
        description: "Vérifiez votre boîte mail (et vos spams).",
      });

      setUnconfirmedEmail(null);
    } catch (error: any) {
      console.error('Erreur resend confirmation:', error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de renvoyer l'email",
        variant: "destructive"
      });
    } finally {
      setIsResendingEmail(false);
    }
  };

  // ========== RENDER ==========
  if (mode === 'signup') {
    return (
      <Form {...signupForm}>
        <form
          onSubmit={signupForm.handleSubmit((data) => handleSignupSubmit(data))}
          className="space-y-4"
        >
          {/* Nom et Prénom */}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={signupForm.control}
              name="firstName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy('Prénom *','First name *')}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <User className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                      <Input
                        {...field}
                        autoComplete="given-name"
                      placeholder={copy("Prénom","First name")}
                        className={accountFieldClass+" pl-10"}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={signupForm.control}
              name="lastName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy('Nom *','Last name *')}</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <User className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                      <Input
                        {...field}
                        autoComplete="family-name"
                      placeholder={copy("Nom","Last name")}
                        className={accountFieldClass+" pl-10"}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={signupForm.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{copy('Email *','Email *')}</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                    <Input
                      {...field}
                      type="email"
                      placeholder={copy("email@exemple.com","you@example.com")}
                      autoComplete="email"
                      className={accountFieldClass+" pl-10"}
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(e.target.value.replace(/\s+/g, '').toLowerCase())}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Mot de passe */}
          <FormField
            control={signupForm.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{copy('Mot de passe *','Password *')}</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                    <Input
                      {...field}
                      type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                      placeholder="••••••••"
                      className={accountFieldClass+" pl-10 pr-10"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword?copy("Masquer le mot de passe","Hide password"):copy("Afficher le mot de passe","Show password")}
                      className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </FormControl>
                <p className="text-xs text-muted-foreground mt-1">
                  {copy('Min 8 caractères, 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial','At least 8 characters, 1 uppercase, 1 lowercase, 1 number and 1 special character')}
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Téléphone (optionnel) */}
          <FormField
            control={signupForm.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                 <FormLabel>{copy('Téléphone (optionnel)','Phone (optional)')}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="tel"
                    placeholder="+33 6 12 34 56 78 ou 06 12 34 56 78"
                    autoComplete="tel"
                  />
                </FormControl>
                <p className="text-xs text-muted-foreground mt-1">
                  {copy('Format accepté : +33612345678 ou 0612345678','Accepted format: +33612345678 or 0612345678')}
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Acceptation des conditions */}
          <FormField
            control={signupForm.control}
            name="acceptTerms"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                <FormControl>
                  <input
                    type="checkbox"
                    checked={field.value}
                    onChange={field.onChange}
                    className="mt-1 h-4 w-4"
                    id="acceptTerms"
                  />
                </FormControl>
                <div className="space-y-1 leading-none">
                  <FormLabel htmlFor="acceptTerms" className="cursor-pointer">
                    {copy("J’accepte les conditions d’utilisation et la politique de confidentialité *","I accept the terms of use and privacy policy *")}
                  </FormLabel>
                  <p className="text-xs text-muted-foreground">
                    {copy('Ce champ est obligatoire pour créer votre compte','This field is required to create your account')}
                  </p>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />

          {/* Bouton de soumission */}
          {/* Résumé des champs requis */}

          <Button
            type="submit"
            className={accountButtonClass}
            disabled={isSignupSubmitting}
          >
            {isSignupSubmitting ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
                {copy('Création de votre compte...','Creating your account…')}
              </>
            ) : (
              <>
                <Shield className="h-5 w-5 mr-2" />
                {copy('Créer mon compte','Create my account')}
              </>
            )}
          </Button>

          {/* Avertissement sécurité */}
          <div className="text-xs text-muted-foreground text-center flex items-center justify-center gap-2 mt-4">
            <Shield className="h-4 w-4 text-primary" />
            <span>{copy("Votre adresse email doit être confirmée.","Your email address must be confirmed.")}</span>
          </div>
        </form>
      </Form>
    );
  }

  // ========== LOGIN MODE ==========
  return (
    <Form {...loginForm}>
      <form
        onSubmit={loginForm.handleSubmit((data) => handleLoginSubmit(data))}
        className="space-y-4"
      >
        <FormField
          control={loginForm.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy('Email','Email')}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                  <Input
                    {...field}
                    type="email"
                    placeholder={copy("email@exemple.com","you@example.com")}
                    autoComplete="email"
                    className={accountFieldClass+" pl-10"}
                    value={field.value ?? ''}
                    onChange={(e) => field.onChange(e.target.value.replace(/\s+/g, '').toLowerCase())}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Mot de passe */}
        <FormField
          control={loginForm.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy('Mot de passe','Password')}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                  <Input
                    {...field}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className={accountFieldClass+" pl-10 pr-10"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword?copy("Masquer le mot de passe","Hide password"):copy("Afficher le mot de passe","Show password")}
                    className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Bouton de soumission */}
        <Button
          type="submit"
          className={accountButtonClass}
          disabled={isLoginSubmitting}
        >
          {isLoginSubmitting ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
              {copy('Connexion en cours...','Signing in…')}
            </>
          ) : (
            <>
              <Shield className="h-5 w-5 mr-2" />
              {copy('Se connecter','Sign in')}
            </>
          )}
        </Button>

        {/* Message informatif */}
        <div className="text-xs text-muted-foreground text-center bg-muted/50 p-3 rounded-md">
          {copy("Confirmez votre adresse email avant de vous connecter. Vérifiez aussi vos courriers indésirables.","Confirm your email before signing in. Check your spam folder too.")}
        </div>

        {/* Bouton renvoyer email si non confirmé */}
        {unconfirmedEmail && (
          <Button
            type="button"
            variant="outline"
            className={accountButtonClass}
            onClick={handleResendConfirmation}
            disabled={isResendingEmail}
          >
            {isResendingEmail ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary mr-2" />
                {copy('Envoi en cours...','Sending…')}
              </>
            ) : (
              <>
                <Mail className="h-4 w-4 mr-2" />
                {copy("Renvoyer l'email de confirmation",'Resend confirmation email')}
              </>
            )}
          </Button>
        )}

        {/* Avertissement sécurité */}
        <div className="text-xs text-muted-foreground text-center flex items-center justify-center gap-2 mt-4">
          <Shield className="h-4 w-4 text-primary" />
          <span>{copy("Ne partagez jamais votre mot de passe.","Never share your password.")}</span>
        </div>
      </form>
    </Form>
  );
};
