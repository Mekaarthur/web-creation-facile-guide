import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { UserCheck, Briefcase, ArrowLeft, ArrowRight, CalendarDays, HeartHandshake } from "lucide-react";
import AccountPageShell, {accountCardClass,useAccountCopy} from "@/components/auth/AccountPageShell";
import { SecureAuthForm } from '@/components/auth/SecureAuthForm';
import { ClientSignupForm } from '@/components/auth/ClientSignupForm';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

type UserType = 'client' | 'prestataire' | 'admin' | null;
type AuthStep = 'userType' | 'login' | 'signup';

const EnhancedAuth = () => {
  const [step, setStep] = useState<AuthStep>(()=>new URLSearchParams(location.search).get('type')==='client'?'login':'userType');
  const [userType, setUserType] = useState<UserType>(()=>new URLSearchParams(location.search).get('type')==='client'?'client':null);
  const navigate = useNavigate();
  const copy=useAccountCopy();
  const { user, session, loading: authLoading } = useAuth();
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (authLoading || !user || !session) return;

    // Éviter toute auto-redirection pendant un flux explicite (sélection + login/signup)
    if (step === 'userType' || step === 'login' || step === 'signup') return;

    let cancelled = false;
    const run = async () => {
      setRedirecting(true);
      try {
        let actualRole: 'admin' | 'user' = 'user';
        let isProvider = false;
        // Direct checks only (avoid edge function flakiness)
        try {
          const { data: adminRow } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', user.id)
            .eq('role', 'admin')
            .maybeSingle();
          if (adminRow?.role === 'admin') actualRole = 'admin';
        } catch {}
        try {
          const { data: providerRow } = await supabase
            .from('providers')
            .select('is_verified')
            .eq('user_id', user.id)
            .maybeSingle();
          if (providerRow?.is_verified) isProvider = true;
        } catch {}
        // Redirect according to role
        await new Promise(r => setTimeout(r, 200));
        if (cancelled) return;
        if (actualRole === 'admin') navigate('/admin', { replace: true });
        else if (isProvider) navigate('/espace-prestataire', { replace: true });
        else navigate('/espace-personnel', { replace: true });
      } finally {
        if (!cancelled) setRedirecting(false);
      }
    };
    run();
    return () => { cancelled = true; };
  }, [authLoading, user, session, step, userType, navigate]);

  const handleUserTypeSelection = (type: UserType) => {
    setUserType(type);
    setStep('login');
  };

  const handleBack = () => {
    if (step === 'login' || step === 'signup') {
      setStep('userType');
      setUserType(null);
    } else {
      navigate('/');
    }
  };

  const roleLabel=userType==="prestataire"?copy("Intervenant","Provider"):userType==="admin"?copy("Administrateur","Administrator"):copy("Client","Customer");
  if(authLoading||redirecting)return <AccountPageShell><p role="status" className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">{copy("Chargement de votre espace…","Loading your account…")}</p></AccountPageShell>;
  const selectClass="flex min-h-28 w-full items-center gap-4 rounded-2xl border border-border bg-background p-5 text-left transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
  return <AccountPageShell wide>
   <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-12">
    <aside className={step==="userType"?"space-y-5":"hidden space-y-5 lg:block"}>
     <p className="text-sm font-semibold text-primary">{copy("Votre espace Bikawô","Your Bikawô account")}</p>
     <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">{copy("Votre quotidien,","Your everyday life,")} <span className="text-primary">{copy("un peu plus léger.","a little lighter.")}</span></h1>
     <p className="max-w-md leading-relaxed text-muted-foreground">{copy("Retrouvez vos programmes, vos interventions ou votre activité professionnelle dans un espace personnel.","Find your programmes, visits or professional activity in your personal account.")}</p>
     <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex gap-3"><CalendarDays className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><p className="font-semibold">{copy("Pour les foyers","For households")}</p><p className="text-sm text-muted-foreground">{copy("Réservations, programmes, suivi et documents.","Bookings, programmes, tracking and documents.")}</p></div></div>
      <div className="flex gap-3"><HeartHandshake className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><p className="font-semibold">{copy("Pour les intervenants","For providers")}</p><p className="text-sm text-muted-foreground">{copy("Missions, disponibilités et profil professionnel.","Missions, availability and professional profile.")}</p></div></div>
     </div>
    </aside>
    <section className="min-w-0">
     {step!=="userType"&&<Button type="button" variant="ghost" onClick={handleBack} className="mb-3 pl-0"><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true"/>{copy("Changer de type de compte","Change account type")}</Button>}
     <Card className={accountCardClass}>
      {step==="userType"?<>
       <CardHeader><CardTitle className="text-2xl font-bold sm:text-3xl">{copy("Bienvenue chez Bikawô","Welcome to Bikawô")}</CardTitle><CardDescription>{copy("Choisissez l’espace correspondant à votre besoin.","Choose the account that suits your needs.")}</CardDescription></CardHeader>
       <CardContent className="space-y-3">
        <button type="button" onClick={()=>handleUserTypeSelection("client")} className={selectClass}><UserCheck className="h-7 w-7 shrink-0 text-primary" aria-hidden="true"/><span className="flex-1"><span className="block text-lg font-bold">{copy("Je suis client","I am a customer")}</span><span className="mt-1 block text-sm text-muted-foreground">{copy("Réserver et organiser mon quotidien.","Book and organise my everyday life.")}</span></span><ArrowRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/></button>
        <button type="button" onClick={()=>handleUserTypeSelection("prestataire")} className={selectClass}><Briefcase className="h-7 w-7 shrink-0 text-primary" aria-hidden="true"/><span className="flex-1"><span className="block text-lg font-bold">{copy("Je suis intervenant","I am a provider")}</span><span className="mt-1 block text-sm text-muted-foreground">{copy("Accéder à mon espace professionnel.","Access my professional account.")}</span></span><ArrowRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/></button>
        <p className="pt-3 text-sm text-muted-foreground">{copy("Vous souhaitez proposer vos services ?","Would you like to offer your services?")} <Link to="/nous-recrutons" className="font-semibold text-primary underline">{copy("Découvrir la candidature","See application information")}</Link></p>
       </CardContent>
      </>:<>
       <CardHeader><CardTitle className="text-2xl font-bold sm:text-3xl">{step==="login"?copy("Connexion","Sign in"):copy("Créer mon compte","Create my account")} · {roleLabel}</CardTitle><CardDescription>{step==="login"?copy("Connectez-vous pour retrouver votre espace.","Sign in to access your account."):copy("Renseignez les informations nécessaires à votre inscription.","Enter the information required to create your account.")}</CardDescription></CardHeader>
       <CardContent className="space-y-5">
        {step==="signup"&&userType==="client"?<ClientSignupForm/>:<SecureAuthForm mode={step} userType={userType} onSuccess={()=>{}}/>}
        {step==="login"&&<Link to="/reset-password" className="block text-center text-sm font-semibold text-primary hover:underline">{copy("Mot de passe oublié ?","Forgot your password?")}</Link>}
        <div className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
         {step==="login"?<>{copy("Pas encore de compte ?","No account yet?")} <button type="button" onClick={()=>setStep("signup")} className="font-semibold text-primary hover:underline">{copy("S’inscrire","Create an account")}</button></>:<>{copy("Vous avez déjà un compte ?","Already have an account?")} <button type="button" onClick={()=>setStep("login")} className="font-semibold text-primary hover:underline">{copy("Se connecter","Sign in")}</button></>}
        </div>
        {userType==="prestataire"&&<p className="text-center text-sm text-muted-foreground">{copy("Une candidature est nécessaire pour rejoindre le réseau.","An application is required to join the network.")} <Link to="/nous-recrutons" className="font-semibold text-primary hover:underline">{copy("Voir les étapes","See the steps")}</Link></p>}
       </CardContent>
      </>}
     </Card>
     <p className="mt-4 text-center text-xs text-muted-foreground"><Link to="/cgu" className="text-primary hover:underline">{copy("Conditions d’utilisation","Terms of use")}</Link> · <Link to="/politique-confidentialite" className="text-primary hover:underline">{copy("Politique de confidentialité","Privacy policy")}</Link></p>
    </section>
   </div>
  </AccountPageShell>;
};
export default EnhancedAuth;
