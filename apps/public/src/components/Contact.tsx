import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { Phone, Mail, MapPin, Clock, ArrowRight, HelpCircle, CalendarDays, Briefcase, HeartHandshake, MessageCircle, ReceiptText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { useSecureForm } from "@/hooks/useSecureForm";
import { contactFormSchema, type ContactFormData } from "@/lib/security-validation";
import EditorialPageHero from "@/components/editorial/EditorialPageHero";

const emptyForm: ContactFormData = {name:"",email:"",phone:"",message:""};

export default function Contact(){
  const {t,i18n}=useTranslation();
  const en=(i18n.resolvedLanguage||i18n.language||"fr").startsWith("en");
  const copy=(fr:string,english:string)=>en?english:fr;
  const [formData,setFormData]=useState<ContactFormData>(emptyForm);
  const [topic,setTopic]=useState("general");
  const [feedback,setFeedback]=useState("");
  const {toast}=useToast();
  const topics=[
    {key:"general",fr:"Autre question",en:"Other question",hint:copy("Expliquez-nous simplement ce dont vous avez besoin.","Tell us what you need help with.")},
    {key:"package",fr:"Composer un package",en:"Build a package",hint:copy("Indiquez les tâches à déléguer et les moments où vous avez besoin d'aide.","Tell us the tasks you need help with and the times that suit you.")},
    {key:"individual",fr:"Service à l'unité",en:"One-off service",hint:copy("Précisez le type de service et votre commune.","Tell us the service type and your town.")},
    {key:"booking",fr:"Réservation ou intervention",en:"Booking or visit",hint:copy("Si vous en avez une, indiquez uniquement votre référence de réservation.","If available, include your booking reference only.")},
    {key:"tax",fr:"Paiement, facture ou crédit d'impôt",en:"Payment, invoice or tax credit",hint:copy("Précisez votre question, sans numéro de carte ni document fiscal.","Describe your question without card numbers or tax documents.")},
    {key:"provider",fr:"Devenir intervenant",en:"Become a provider",hint:copy("Précisez votre activité et vos questions, sans joindre de justificatifs.","Tell us about your activity and questions without attaching documents.")},
    {key:"business",fr:"Besoin professionnel",en:"Business enquiry",hint:copy("Décrivez le besoin de votre entreprise.","Describe your business needs.")},
    {key:"privacy",fr:"Données personnelles",en:"Personal data",hint:copy("Décrivez votre demande sans pièce d'identité ni donnée sensible.","Describe your request without ID documents or sensitive information.")}
  ];
  const selected=topics.find(x=>x.key===topic)||topics[0];
  const {handleSubmit,isSubmitting,errors}=useSecureForm({
    schema:contactFormSchema,
    onSubmit:async(validatedData)=>{
      // Preserve the existing API contract; the selected topic is included in
      // the message sent to the support team rather than a new backend field.
      try{
        const {data,error}=await supabase.functions.invoke("send-contact-email",{
          body:{...validatedData,message:"Motif / Topic : "+selected.fr+"\n\n"+validatedData.message}
        });
        if(error||data?.success===false||data?.error)throw new Error("Contact delivery failed");
        setFormData(emptyForm);setTopic("general");
        const message=copy("Votre message a été envoyé à notre équipe.","Your message has been sent to our team.");
        setFeedback(message);
        toast({title:copy("Message envoyé","Message sent"),description:message});
      }catch{
        const message=copy("L’envoi n’a pas abouti. Votre texte est conservé ; réessayez ou écrivez à contact@bikawo.com.","Your message could not be sent. Your text is preserved; try again or email contact@bikawo.com.");
        setFeedback(message);toast({title:copy("Envoi impossible","Unable to send"),description:message,variant:"destructive"});
      }
    },
    rateLimitKey:formData.email||"anonymous",rateLimitAction:"contact_form"
  });
  const change=(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>setFormData(p=>({...p,[e.target.name]:e.target.value}));
  const shortcuts=[
    {icon:HeartHandshake,title:copy("Trouver le bon package","Find the right package"),text:copy("Comparez les huit formules personnalisables.","Compare eight customisable packages."),to:"/packages"},
    {icon:CalendarDays,title:copy("Réserver à l’unité","Book a one-off service"),text:copy("Découvrez les prestations ponctuelles.","Explore one-off services."),to:"/services"},
    {icon:ReceiptText,title:copy("Comprendre le crédit d’impôt","Understand the tax credit"),text:copy("Conditions et démarches à connaître.","Conditions and steps to know."),to:"/credit-impot"},
    {icon:Briefcase,title:copy("Devenir intervenant","Become a provider"),text:copy("Retrouvez les informations de candidature.","Find application information."),to:"/nous-recrutons"}
  ];
  const fieldClass="min-h-12 rounded-xl border-border bg-background text-base";
  return <section id="contact" className="bg-background">
    <EditorialPageHero eyebrow={copy("Nous contacter","Contact Bikawô")} title={copy("Parlons de votre","Let’s talk about your")} accent={copy("quotidien.","everyday life.")} description={copy("Une question avant de réserver, un programme à organiser ou besoin d’aide avec votre compte ? Nous vous orientons vers la bonne solution.","A question before booking, a programme to organise or help with your account? We’ll help you find the right next step.")}>
      <a href="#contact-message" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{copy("Écrire à l’équipe","Write to our team")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></a>
    </EditorialPageHero>
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <section aria-labelledby="contact-shortcuts">
        <h2 id="contact-shortcuts" className="text-2xl font-bold tracking-tight sm:text-3xl">{copy("Que souhaitez-vous faire ?","What would you like to do?")}</h2>
        <p className="mt-2 text-muted-foreground">{copy("Retrouvez directement les informations utiles à votre situation.","Find the information relevant to your situation.")}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {shortcuts.map(({icon:Icon,title,text,to})=><Link key={to} to={to} className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <Icon className="mb-4 h-6 w-6 text-primary" aria-hidden="true"/><h3 className="font-semibold">{title}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{text}</p><ArrowRight className="mt-4 h-4 w-4 text-primary" aria-hidden="true"/>
          </Link>)}
        </div>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-8">
        <section id="contact-message" aria-labelledby="contact-form-heading" data-clarity-mask="true" className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-8">
          <h2 id="contact-form-heading" className="text-2xl font-bold tracking-tight">{copy("Écrivez-nous","Write to us")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{copy("Choisissez le motif de votre demande. Les champs marqués d’un astérisque sont obligatoires.","Choose your reason for contacting us. Fields marked with an asterisk are required.")}</p>
          <form className="mt-6 space-y-5" onSubmit={async e=>{e.preventDefault();setFeedback("");await handleSubmit(formData);}}>
            <div className="space-y-2">
              <label htmlFor="contact-topic" className="text-sm font-semibold">{copy("Motif de votre demande","Reason for contacting us")}</label>
              <select id="contact-topic" value={topic} disabled={isSubmitting} onChange={e=>setTopic(e.target.value)} className="block min-h-12 w-full rounded-xl border border-border bg-background px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{topics.map(x=><option key={x.key} value={x.key}>{en?x.en:x.fr}</option>)}</select>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <label htmlFor="name" className="text-sm font-semibold">{t("contact.fullName")} *</label><Input className={fieldClass} id="name" name="name" autoComplete="name" value={formData.name} onChange={change} disabled={isSubmitting} required maxLength={100} aria-invalid={!!errors.name} aria-describedby={errors.name?"contact-error-name":undefined}/>
                {errors.name&&<p id="contact-error-name" className="text-sm text-destructive">{copy("Vérifiez votre nom.","Check your name.")}</p>}
              </div>
              <div className="min-w-0 space-y-2">
                <label htmlFor="email" className="text-sm font-semibold">{t("contact.emailLabel")} *</label><Input className={fieldClass} id="email" name="email" type="email" autoComplete="email" value={formData.email} onChange={change} disabled={isSubmitting} required aria-invalid={!!errors.email} aria-describedby={errors.email?"contact-error-email":undefined}/>
                {errors.email&&<p id="contact-error-email" className="text-sm text-destructive">{copy("Vérifiez votre adresse email.","Check your email address.")}</p>}
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="phone" className="text-sm font-semibold">{t("contact.phone")} {copy("(facultatif)","(optional)")}</label><Input className={fieldClass} id="phone" name="phone" type="tel" autoComplete="tel" value={formData.phone||""} onChange={change} disabled={isSubmitting} maxLength={20} aria-invalid={!!errors.phone} aria-describedby={errors.phone?"contact-error-phone":undefined}/>
              {errors.phone&&<p id="contact-error-phone" className="text-sm text-destructive">{copy("Vérifiez votre numéro de téléphone.","Check your phone number.")}</p>}
            </div>
            <div className="space-y-2">
              <label htmlFor="message" className="text-sm font-semibold">{t("contact.message")} *</label>
              <p id="contact-message-hint" className="text-sm text-muted-foreground">{selected.hint}</p>
              <Textarea id="message" name="message" className="min-h-36 rounded-xl border-border bg-background text-base" value={formData.message} onChange={change} disabled={isSubmitting} required minLength={10} maxLength={4800} aria-invalid={!!errors.message} aria-describedby={"contact-message-hint"+(errors.message?" contact-error-message":"")}/>
              {errors.message&&<p id="contact-error-message" className="text-sm text-destructive">{copy("Votre message doit contenir entre 10 et 4 800 caractères.","Your message must contain 10 to 4,800 characters.")}</p>}
            </div>
            <p className="rounded-xl bg-muted/60 p-3 text-sm leading-relaxed text-muted-foreground">{copy("Ne communiquez pas de données médicales, de pièces d’identité, de mots de passe ou de coordonnées bancaires. Consultez notre ","Do not include medical data, ID documents, passwords or bank details. Read our ")}<Link to="/politique-confidentialite" className="font-semibold text-primary underline">{copy("politique de confidentialité","privacy policy")}</Link>.</p>
            <Button type="submit" disabled={isSubmitting} className="min-h-12 w-full rounded-xl bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto">{isSubmitting?copy("Envoi en cours…","Sending…"):copy("Envoyer mon message","Send my message")}</Button>
            {feedback&&<p role="status" className="text-sm">{feedback}</p>}
          </form>
        </section>
        <aside className="space-y-4" aria-label={copy("Autres moyens de nous joindre","Other ways to reach us")}>
          <div className="rounded-2xl bg-[#fbf8f3] p-5 dark:bg-card sm:p-6">
            <h2 className="text-xl font-bold">{copy("Une équipe à votre écoute","A team here to help")}</h2>
            <ul className="mt-5 space-y-5 text-sm">
              <li className="flex gap-3"><Phone className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><p className="font-semibold">{copy("Par téléphone","By phone")}</p><a href="tel:+33609085390" className="mt-1 inline-block font-semibold text-primary underline-offset-4 hover:underline">06 09 08 53 90</a></div></li>
              <li className="flex gap-3"><Mail className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div className="min-w-0"><p className="font-semibold">{copy("Par email","By email")}</p><a href="mailto:contact@bikawo.com" className="mt-1 inline-block break-all font-semibold text-primary underline-offset-4 hover:underline">contact@bikawo.com</a></div></li>
              <li className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><p className="font-semibold">{copy("Horaires de traitement","Support hours")}</p><p className="mt-1 text-muted-foreground">{copy("9 h–18 h, heures ouvrées","9 am–6 pm, business hours")}</p></div></li>
              <li className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><p className="font-semibold">{copy("Adresse administrative","Registered address")}</p><p className="mt-1 text-muted-foreground">231 rue Saint-Honoré, 75001 Paris</p><p className="text-muted-foreground">{copy("Rendez-vous sur demande.","Appointments on request.")}</p></div></li>
            </ul>
          </div>
          <Link to="/aide" className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5 hover:border-primary/60"><HelpCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 className="font-semibold">{copy("Consulter le centre d’aide","Visit the help centre")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Retrouvez nos réponses aux questions courantes.","Find answers to common questions.")}</p></div><ArrowRight className="ml-auto h-4 w-4 shrink-0 text-primary" aria-hidden="true"/></Link>
          <Link to="/espace-personnel" className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5 hover:border-primary/60"><MessageCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 className="font-semibold">{copy("Suivre mes réservations","Track my bookings")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Accédez à votre espace personnel.","Go to your personal account.")}</p></div><ArrowRight className="ml-auto h-4 w-4 shrink-0 text-primary" aria-hidden="true"/></Link>
        </aside>
      </div>
    </div>
  </section>;
}
