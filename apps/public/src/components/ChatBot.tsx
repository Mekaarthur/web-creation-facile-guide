import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, X, Send, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { guideAnswer, type GuideLanguage } from "@/utils/chatbotGuide";

type Message = { id: number; text: string; sender: "user" | "bot"; actions?: {label:string;to:string}[] };

export default function ChatBot() {
  const { copy, locale } = usePublicCopy();
  const language: GuideLanguage = locale.startsWith("en") ? "en" : "fr";
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const sequence = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener("open-chatbot", open);
    return () => window.removeEventListener("open-chatbot", open);
  }, []);
  useEffect(() => {
    if (isOpen) field.current?.focus();
  }, [isOpen]);
  useEffect(() => {
    if (isOpen) end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, isOpen]);
  const close = () => { setIsOpen(false); trigger.current?.focus(); };
  const send = (raw: string) => {
    const question = raw.trim().slice(0, 500);
    if (!question) return;
    const result = guideAnswer(question, language);
    const firstId = ++sequence.current;
    const secondId = ++sequence.current;
    setMessages(previous => [...previous, {id:firstId, text:question, sender:"user" as const}, {id:secondId, sender:"bot" as const, ...result}].slice(-40));
    setInput("");
  };
  const prompts = [
    copy("Quels packages choisir ?", "Which packages are available?"),
    copy("Comment réserver ?", "How do I book?"),
    copy("Quels sont les tarifs ?", "What are the prices?"),
    copy("Crédit d’impôt", "Tax credit"),
  ];
  return <>
    <Button ref={trigger} size="icon" aria-label={isOpen ? copy("Fermer l’assistant", "Close assistant") : copy("Ouvrir l’assistant", "Open assistant")} aria-expanded={isOpen}
      onClick={() => isOpen ? close() : setIsOpen(true)}
      className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 w-14 h-14 rounded-full shadow-lg">
      {isOpen ? <X aria-hidden="true"/> : <MessageCircle aria-hidden="true"/>}
    </Button>
    {isOpen && <section data-clarity-mask="true" aria-label={copy("Assistant Bikawô", "Bikawô assistant")}
      onKeyDown={e => { if (e.key === "Escape") close(); }}
      className="fixed bottom-36 lg:bottom-24 right-2 sm:right-6 z-50 w-[calc(100%_-_1rem)] max-w-sm h-[min(520px,calc(100dvh_-_10rem))] flex flex-col overflow-hidden rounded-2xl border bg-background shadow-xl">
      <header className="bg-primary text-primary-foreground p-4 flex items-center justify-between gap-2 shrink-0">
        <div><p className="text-xs tracking-widest uppercase opacity-90">BIKAWÔ</p><h2 className="font-semibold">{copy("Votre assistant d’orientation", "Your service guide")}</h2></div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-white/15" aria-label={copy("Effacer la conversation", "Clear conversation")} onClick={() => {setMessages([]);setInput("");field.current?.focus();}}><RotateCcw className="h-4 w-4"/></Button>
          <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-white/15" aria-label={copy("Fermer", "Close")} onClick={close}><X className="h-5 w-5"/></Button>
        </div>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3" role="log" aria-live="polite" aria-relevant="additions">
        <div className="bg-muted/60 rounded-xl p-3 text-sm">
          {copy("Bonjour ! Une aide pour votre quotidien ? Je peux vous guider vers les packages ou les services à l’unité, et expliquer les étapes de réservation.", "Hello! Need help with daily life? I can guide you towards packages or individual services and explain how to book.")}
          <p className="text-xs text-muted-foreground mt-2">{copy("Guide automatique : les réponses sont prédéfinies, pas générées par IA.", "Automated guide: answers are predefined, not AI-generated.")}</p>
        </div>
        {!messages.length && <div className="grid grid-cols-2 gap-2">{prompts.map(prompt => <Button key={prompt} variant="outline" size="sm" className="h-auto min-h-9 whitespace-normal text-xs" onClick={() => send(prompt)}>{prompt}</Button>)}</div>}
        {messages.map(message => <div key={message.id} className={message.sender === "user" ? "ml-7 bg-primary text-primary-foreground rounded-xl p-3 text-sm break-words whitespace-pre-wrap" : "mr-5 bg-muted/60 rounded-xl p-3 text-sm break-words whitespace-pre-wrap"}>
          {message.text}
          {message.actions?.length ? <div className="mt-3 flex flex-wrap gap-2">{message.actions.map(action => <Button key={action.to} asChild variant="outline" size="sm" className="h-auto min-h-8 whitespace-normal text-xs"><Link to={action.to} onClick={close}>{action.label}</Link></Button>)}</div> : null}
        </div>)}
        <div ref={end}/>
      </div>
      <div className="border-t p-3 shrink-0 space-y-2">
        <p className="text-xs text-muted-foreground">{copy("Ce guide traite vos questions localement sans les envoyer à notre service de chat. Ne saisissez aucune donnée personnelle.", "This guide processes questions locally without sending them to our chat service. Do not enter personal data.")} <Link to="/politique-confidentialite" onClick={close} className="underline">{copy("Confidentialité", "Privacy")}</Link></p>
        <form className="flex gap-2" onSubmit={e => {e.preventDefault();send(input);}}>
          <Input ref={field} value={input} onChange={e => setInput(e.target.value)} maxLength={500} aria-label={copy("Votre question", "Your question")} placeholder={copy("Votre question…", "Your question…")} className="min-w-0"/>
          <Button type="submit" size="icon" disabled={!input.trim()} aria-label={copy("Envoyer", "Send")}><Send className="h-4 w-4"/></Button>
        </form>
        <div className="flex justify-between gap-2 text-xs"><Link to="/services" onClick={close} className="text-primary underline">{copy("Services", "Services")}</Link><Link to="/contact" onClick={close} className="text-primary underline">{copy("Parler à l’équipe", "Contact our team")}</Link></div>
      </div>
    </section>}
  </>;
}
