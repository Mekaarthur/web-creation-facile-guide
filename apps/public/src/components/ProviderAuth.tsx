import AccountPageShell,{accountCardClass,accountButtonClass,accountFieldClass,useAccountCopy} from "@/components/auth/AccountPageShell";
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { checkEmailExists, mapAuthError } from '@/lib/authUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { authSchema, providerSignupSchema, type AuthForm, type ProviderSignupForm } from '@/lib/validations';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Progress } from '@/components/ui/progress';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  Briefcase,
  CheckCircle,
  X,
  Phone,
  Euro,
  Calendar,
  Shield,
  Clock,
  ArrowLeft
} from 'lucide-react';

type AuthStep = 'login' | 'signup';

const ProviderAuth = () => {
  const [step, setStep] = useState<AuthStep>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const copy=useAccountCopy();
  const { toast } = useToast();

  const loginForm = useForm<AuthForm>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const signupForm = useForm<ProviderSignupForm>({
    resolver: zodResolver(providerSignupSchema),
    defaultValues: {
      email: '',
      password: '',
      name: '',
      phone: '',
    },
    mode: 'onChange',
  });

  useEffect(() => {
    localStorage.removeItem('providerLoginAttempts');
  }, []);

  useEffect(() => {
    if (step === 'signup') {
      setTimeout(() => {
        signupForm.setFocus('name');
      }, 0);
    }
  }, [step, signupForm]);

  const handleLogin = async (data: AuthForm) => {
    setLoading(true);

    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (error) throw mapAuthError(error);

      if (!authData.user) {
        throw new Error('Erreur lors de la connexion');
      }

      const { data: providerData, error: providerError } = await supabase
        .from('providers')
        .select('id, is_verified')
        .eq('user_id', authData.user.id)
        .maybeSingle();

      if (providerError) {
        console.error('Error checking provider status:', providerError);
      }

      if (!providerData) {
        await supabase.auth.signOut();
        throw new Error('Ce compte n\'est pas un compte prestataire. Veuillez soumettre votre candidature sur la page "Nous recrutons".');
      }

      if (!providerData.is_verified) {
        toast({
          title: "Compte en cours de validation",
          description: "Votre dossier est en attente de validation. Complétez votre onboarding.",
        });
        navigate('/provider-onboarding');
        return;
      }

      toast({
        title: "Connexion réussie",
        description: "Bienvenue dans votre espace prestataire",
      });

      navigate('/espace-prestataire');
    } catch (error: any) {
      toast({
        title: "Erreur de connexion",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (data: ProviderSignupForm) => {
    setLoading(true);

    try {
      const existsCheck = await checkEmailExists(data.email, data.phone);
      if (existsCheck.exists) {
        if (existsCheck.field === 'email') throw new Error('Cette adresse email est déjà utilisée');
        if (existsCheck.field === 'phone') throw new Error('Ce numéro de téléphone est déjà utilisé');
        throw new Error('Cet identifiant est déjà utilisé');
      }

      const redirectUrl = `${window.location.origin}/auth/complete`;

      const { data: authData, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: data.name,
            phone: data.phone,
            user_type: 'prestataire',
          },
          emailRedirectTo: redirectUrl
        },
      });

      if (error) throw mapAuthError(error);

      if (authData.user && Array.isArray((authData.user as any).identities) && (authData.user as any).identities.length === 0) {
        throw new Error('Cette adresse email est déjà utilisée');
      }

      if (authData.user) {
        // Créer le record providers immédiatement (statut en attente)
        const { error: providerError } = await supabase.from('providers').insert({
          user_id: authData.user.id,
          business_name: data.name.trim(),
          status: 'pending',
          is_verified: false,
        });
        if (providerError) {
          console.warn('[ProviderAuth] providers insert:', providerError.message);
        }

        // Ajouter le rôle provider
        const { error: roleError } = await supabase.from('user_roles').insert({
          user_id: authData.user.id,
          role: 'provider',
        });
        if (roleError) {
          console.warn('[ProviderAuth] user_roles insert:', roleError.message);
        }
      }

      if (authData.user && !authData.user.email_confirmed_at) {
        try {
          const { error: emailError } = await supabase.functions.invoke('send-confirmation-email', {
            body: {
              userEmail: data.email,
              userId: authData.user.id,
              confirmationToken: authData.session?.access_token
            }
          });

          if (emailError) {
            console.error('Erreur envoi email:', emailError);
          }
        } catch (emailError) {
          console.error('Erreur lors de l\'envoi de l\'email de confirmation:', emailError);
        }
      }

      toast({
        title: "Inscription réussie ! 🎉",
        description: "Un email de confirmation a été envoyé. Veuillez cliquer sur le lien pour activer votre compte prestataire.",
      });
    } catch (error: any) {
      if (error.message.includes('déjà utilisé') || error.message.includes('déjà utilisée')) {
        toast({
          title: "❌ Identifiant déjà utilisé",
          description: error.message,
          variant: "destructive",
          action: (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStep('login')}
            >
              💡 Se connecter
            </Button>
          ),
        });
      } else {
        toast({
          title: "Erreur d'inscription",
          description: error.message,
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const getPasswordStrength = (password: string) => {
    let strength = 0;
    const checks = {
      length: password.length >= 8,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[^A-Za-z0-9]/.test(password),
    };

    strength = Object.values(checks).filter(Boolean).length;
    return { strength, checks };
  };

  const renderPasswordStrength = (password: string) => {
    if (!password) return null;

    const { strength, checks } = getPasswordStrength(password);
    const percentage = (strength / 5) * 100;

    const getColor = () => {
      if (percentage < 40) return 'bg-red-500';
      if (percentage < 80) return 'bg-yellow-500';
      return 'bg-green-500';
    };

    const getLabel = () => {
      if (percentage < 40) return copy('Faible','Weak');
      if (percentage < 80) return copy('Moyen','Medium');
      return copy('Fort','Strong');
    };

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <Progress value={percentage} className="h-1" />
            <div className={`h-1 ${getColor()} rounded-full transition-all duration-300`}
                 style={{ width: `${percentage}%` }} />
          </div>
          <span className="text-xs font-medium">{getLabel()}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className={`flex items-center gap-1 ${checks.length ? 'text-green-600' : 'text-red-500'}`}>
            {checks.length ? <CheckCircle className="h-3 w-3" /> : <X className="h-3 w-3" />}
            {copy('8+ caractères','8+ characters')}
          </div>
          <div className={`flex items-center gap-1 ${checks.uppercase ? 'text-green-600' : 'text-red-500'}`}>
            {checks.uppercase ? <CheckCircle className="h-3 w-3" /> : <X className="h-3 w-3" />}
            {copy('Majuscule','Uppercase')}
          </div>
          <div className={`flex items-center gap-1 ${checks.lowercase ? 'text-green-600' : 'text-red-500'}`}>
            {checks.lowercase ? <CheckCircle className="h-3 w-3" /> : <X className="h-3 w-3" />}
            {copy('Minuscule','Lowercase')}
          </div>
          <div className={`flex items-center gap-1 ${checks.number ? 'text-green-600' : 'text-red-500'}`}>
            {checks.number ? <CheckCircle className="h-3 w-3" /> : <X className="h-3 w-3" />}
            {copy('Chiffre','Number')}
          </div>
          <div className={`flex items-center gap-1 ${checks.special ? 'text-green-600' : 'text-red-500'}`}>
            {checks.special ? <CheckCircle className="h-3 w-3" /> : <X className="h-3 w-3" />}
            {copy('Spécial (!@#...)','Special character')}
          </div>
        </div>
      </div>
    );
  };

  return <AccountPageShell wide>
    <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
      <aside className="space-y-5">
        <p className="text-sm font-semibold text-primary">{copy("Espace intervenant","Provider account")}</p>
        <h1 className="text-4xl font-bold tracking-tight">{copy("Organisez votre activité avec Bikawô.","Organise your work with Bikawô.")}</h1>
        <p className="text-muted-foreground leading-relaxed">{copy("Retrouvez les missions, le planning et les informations de votre profil professionnel.","Find your missions, schedule and professional profile information.")}</p>
        <Link to="/nous-recrutons" className="inline-block text-primary font-semibold hover:underline">{copy("Découvrir les étapes de candidature","See application steps")}</Link>
      </aside>
          {/* Right side - Auth Form */}
          <div>
            <Card className={accountCardClass}>
              <CardHeader className="space-y-1 pb-4">
                <div className="flex items-center justify-center mb-2">
                  <div className="p-3 rounded-full bg-primary/10">
                    <Briefcase className="h-8 w-8 text-primary" />
                  </div>
                </div>
                <CardTitle className="text-xl font-bold text-center">
                  {step === 'login' ? copy('Connexion intervenant','Provider sign in') : copy('Créer mon compte','Create my account')}
                </CardTitle>
                <CardDescription className="text-center">
                  {step === 'login' ? copy('Accédez à votre espace professionnel','Access your professional account') : copy('Créez votre accès professionnel','Create your professional account')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {step === 'login' ? (
                  <Form {...loginForm}>
                    <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                      <FormField
                        control={loginForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Mail className="h-4 w-4" />
                              Email
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                autoComplete="email"
                                placeholder={copy('votre@email.com','you@example.com')}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={loginForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Lock className="h-4 w-4" />
                              {copy('Mot de passe','Password')}
                            </FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input
                                  type={showPassword ? "text" : "password"}
                                  autoComplete="current-password"
                                  placeholder={copy('Votre mot de passe','Your password')}
                                  className={accountFieldClass+" pr-10"}
                                  {...field}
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
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className={accountButtonClass}
                        disabled={loading}
                      >
                        {loading ? copy('Connexion…','Signing in…') : copy('Se connecter','Sign in')}
                      </Button>

                      <div className="text-center space-y-2">
                        <Button
                          type="button"
                          variant="link"
                          className="text-sm text-muted-foreground"
                          onClick={() => navigate('/reset-password')}
                        >
                          {copy('Mot de passe oublié ?','Forgot your password?')}
                        </Button>
                        <div className="text-sm text-muted-foreground">
                          Pas encore de compte ?{" "}
                          <Button
                            type="button"
                            variant="link"
                            className="text-primary p-0 h-auto font-semibold"
                            onClick={() => setStep('signup')}
                          >
                            Devenir prestataire
                          </Button>
                        </div>
                      </div>
                    </form>
                  </Form>
                ) : (
                  <Form {...signupForm}>
                    <form onSubmit={signupForm.handleSubmit(handleSignUp)} className="space-y-4">
                      <FormField
                        control={signupForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <User className="h-4 w-4" />
                              {copy('Nom complet','Full name')}
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="text"
                                autoComplete="name"
                                inputMode="text"
                                autoFocus
                                enterKeyHint="next"
                                placeholder={copy('Votre nom complet','Your full name')}
                                maxLength={50}
                                value={field.value ?? ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  signupForm.setValue('name', val, { shouldDirty: true, shouldTouch: true });
                                  field.onChange(val);
                                }}
                                onInput={(e) => field.onChange((e.target as HTMLInputElement).value)}
                                onBlur={field.onBlur}
                                name={field.name}
                                ref={field.ref}
                                aria-required="true"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={signupForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Mail className="h-4 w-4" />
                              Email
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                placeholder={copy('votre@email.com','you@example.com')}
                                autoComplete="email"
                                value={field.value ?? ''}
                                onChange={(e) => {
                                  signupForm.setValue('email', e.target.value, { shouldDirty: true, shouldTouch: true });
                                  field.onChange(e.target.value);
                                }}
                                onInput={(e) => field.onChange((e.target as HTMLInputElement).value)}
                                onBlur={field.onBlur}
                                name={field.name}
                                ref={field.ref}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={signupForm.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Phone className="h-4 w-4" />
                              {copy('Téléphone','Phone')}
                            </FormLabel>
                            <FormControl>
                              <Input type="tel" autoComplete="tel" inputMode="tel" placeholder={copy('Votre numéro de téléphone','Your phone number')} {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={signupForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Lock className="h-4 w-4" />
                              {copy('Mot de passe','Password')}
                            </FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input
                                  type={showPassword ? "text" : "password"}
                                  autoComplete="new-password"
                                  placeholder={copy('Créer un mot de passe sécurisé','Create a password')}
                                  className={accountFieldClass+" pr-10"}
                                  {...field}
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
                            </FormControl>
                            {renderPasswordStrength(field.value || '')}
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className={accountButtonClass}
                        disabled={loading}
                      >
                        {loading ? copy('Inscription…','Creating account…') : copy('Créer mon compte prestataire','Create my provider account')}
                      </Button>

                      <div className="text-center">
                        <div className="text-sm text-muted-foreground">
                          Déjà un compte ?{" "}
                          <Button
                            type="button"
                            variant="link"
                            className="text-primary p-0 h-auto font-semibold"
                            onClick={() => setStep('login')}
                          >
                            {copy('Se connecter','Sign in')}
                          </Button>
                        </div>
                      </div>

                      <p className="text-xs text-center text-muted-foreground">
                        En créant un compte, vous acceptez nos{" "}
                        <Link to="/cgv" className="text-primary hover:underline">CGV</Link>
                        {" "}et notre{" "}
                        <Link to="/politique-confidentialite" className="text-primary hover:underline">{copy('politique de confidentialité','privacy policy')}</Link>
                      </p>
                    </form>
                  </Form>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
    </AccountPageShell>;
};

export default ProviderAuth;
