import {accountButtonClass,accountFieldClass,useAccountCopy} from "@/components/auth/AccountPageShell";
import { packageReturnPath,savePackageSignupReturn } from "@/utils/packageDraft";
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Eye, EyeOff, Mail, Lock, User, Shield, Gift } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Checkbox } from '@/components/ui/checkbox';

// Schéma de validation simplifié pour l'inscription client
const clientSignupSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "Le prénom doit contenir au moins 2 caractères")
    .max(100, "Le prénom ne peut pas dépasser 100 caractères")
    .regex(/^[a-zA-ZÀ-ÿ\s'-]+$/, "Seuls les lettres, espaces, tirets et apostrophes sont autorisés"),
  lastName: z
    .string()
    .trim()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(100, "Le nom ne peut pas dépasser 100 caractères")
    .regex(/^[a-zA-ZÀ-ÿ\s'-]+$/, "Seuls les lettres, espaces, tirets et apostrophes sont autorisés"),
  email: z
    .string()
    .min(1, "L'adresse email est obligatoire")
    .email("Format d'email invalide")
    .max(255, "L'email est trop long")
    .transform(val => val.trim().toLowerCase()),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères")
    .max(128, "Le mot de passe ne peut pas dépasser 128 caractères")
    .regex(/[a-z]/, "Le mot de passe doit contenir au moins une lettre minuscule")
    .regex(/[A-Z]/, "Le mot de passe doit contenir au moins une lettre majuscule")
    .regex(/[0-9]/, "Le mot de passe doit contenir au moins un chiffre")
    .regex(/[^A-Za-z0-9]/, "Le mot de passe doit contenir au moins un caractère spécial"),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal('')),
  acceptTerms: z
    .boolean()
    .refine((val) => val === true, {
      message: "Vous devez accepter les conditions d'utilisation"
    }),
  isAdult: z
    .boolean()
    .refine((val) => val === true, {
      message: "Vous devez certifier avoir au moins 18 ans"
    }),
});

type ClientSignupFormData = z.infer<typeof clientSignupSchema>;

export const ClientSignupForm = () => {
  const copy=useAccountCopy();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const { toast } = useToast();
  const navigate = useNavigate();

  // R-CLI-06: capture ?ref= depuis l'URL (ex: partagé via shareReferralCode)
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref) setReferralCode(ref.toUpperCase());
  }, []);

  const form = useForm<ClientSignupFormData>({
    resolver: zodResolver(clientSignupSchema),
    mode: 'onBlur',
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      acceptTerms: false,
      isAdult: false,
    },
  });

  const onSubmit = async (data: ClientSignupFormData) => {
    setIsSubmitting(true);

    try {
      // Normaliser l'email
      const normalizedEmail = data.email.trim().toLowerCase();

      const returnPath=packageReturnPath(new URLSearchParams(window.location.search).get("redirect"));
      const completionUrl=new URL("/auth/complete",window.location.origin);
      if(returnPath)completionUrl.searchParams.set("redirect",returnPath);
      const redirectUrl=`${window.location.origin}/auth/complete`;

      const { data: authData, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: data.password,
        options: {
          data: {
            full_name: `${data.firstName} ${data.lastName}`,
            first_name: data.firstName,
            last_name: data.lastName,
            user_type: 'client',
            phone: data.phone || null,
          },
          emailRedirectTo: redirectUrl
        },
      });

      if (error) {
        console.error('Signup error:', error);

        if (error.message.includes('already') || error.message.includes('exists') || error.message.includes('User already registered')) {
          throw new Error('Cet email est déjà utilisé. Veuillez vous connecter ou utiliser une autre adresse.');
        }
        if (error.message.includes('password')) {
          throw new Error('Le mot de passe ne respecte pas les critères de sécurité requis.');
        }
        if (error.message.includes('email')) {
          throw new Error('Format d\'email invalide. Veuillez vérifier votre adresse.');
        }
        throw new Error('Une erreur est survenue lors de l\'inscription. Veuillez réessayer.');
      }

      // Vérifier si l'utilisateur existe déjà (identities vide)
      if (authData.user && Array.isArray((authData.user as any).identities) && (authData.user as any).identities.length === 0) {
        throw new Error('Cet email est déjà utilisé. Veuillez vous connecter.');
      }

      // R-CLI-06: appliquer le code parrain si renseigné
      if (authData.user && referralCode.trim()) {
        try {
          await supabase.rpc('create_referral_from_code', {
            p_referral_code: referralCode.trim().toUpperCase(),
            p_referred_email: normalizedEmail,
            p_referred_type: 'client',
          });
        } catch (refError) {
          console.warn('Code parrain non appliqué (non-bloquant):', refError);
        }
      }

      toast({
        title: "Inscription réussie ! 🎉",
        description: "Un email de confirmation a été envoyé. Vérifiez votre boîte mail.",
      });

      savePackageSignupReturn(returnPath);
      form.reset();
      navigate(completionUrl.pathname+completionUrl.search);

    } catch (error: any) {
      console.error('Form submission error:', error);
      toast({
        title: "Erreur d'inscription",
        description: error.message || "Une erreur est survenue. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Prénom et Nom */}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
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
                      disabled={isSubmitting}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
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
                      disabled={isSubmitting}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Email */}
        <FormField
          control={form.control}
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
                    disabled={isSubmitting}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Mot de passe */}
        <FormField
          control={form.control}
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
                    disabled={isSubmitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword?copy("Masquer le mot de passe","Hide password"):copy("Afficher le mot de passe","Show password")}
                    className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                    disabled={isSubmitting}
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

        {/* Code parrain (optionnel) */}
        <div className="space-y-1">
          <label htmlFor="client-referral-code" className="text-sm font-medium">{copy('Code parrain (optionnel)','Referral code (optional)')}</label>
          <div className="relative">
            <Gift className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
            <Input
              id="client-referral-code"
              placeholder="BIKA-XXXXX"
              value={referralCode}
              onChange={e => setReferralCode(e.target.value.toUpperCase())}
              className={accountFieldClass+" pl-10 font-mono"}
              disabled={isSubmitting}
              maxLength={10}
            />
          </div>
        </div>

        {/* Téléphone (optionnel) */}
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy('Téléphone (optionnel)','Phone (optional)')}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="tel"
                  placeholder="+33 6 12 34 56 78"
                  autoComplete="tel"
                  disabled={isSubmitting}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Vérification d'âge */}
        <FormField
          control={form.control}
          name="isAdult"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isSubmitting}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel className="cursor-pointer">
                  {copy('Je certifie avoir au moins 18 ans *','I confirm I am at least 18 years old *')}
                </FormLabel>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />

        {/* Acceptation des conditions */}
        <FormField
          control={form.control}
          name="acceptTerms"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isSubmitting}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel className="cursor-pointer">
                  {copy("J’accepte les","I accept the")}{' '}
                  <Link to="/cgu" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">
                    {copy("conditions d'utilisation",'terms of use')}
                  </Link>
                  {' '}{copy("et la","and the")}{' '}
                  <Link to="/politique-confidentialite" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">
                    {copy('politique de confidentialité','privacy policy')}
                  </Link>
                  {' '}*
                </FormLabel>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />

        {/* Résumé des champs requis */}

        {/* Bouton de soumission */}
        <Button
          type="submit"
          className={accountButtonClass}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
              {copy('Création de votre compte...','Creating your account…')}
            </>
          ) : (
            <>
              <Shield className="h-5 w-5 mr-2" />
              {copy('Créer mon compte client','Create my customer account')}
            </>
          )}
        </Button>
      </form>
    </Form>
  );
};
