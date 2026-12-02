import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
type Message = { id: string; mine: boolean; body: string };

export default function FamilyPackageChat({ proposalId }: { proposalId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft,setDraft] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [loaded,setLoaded] = useState(false);

  async function load(message?: string) {
    setBusy(true);
    setError("");
    try {
      const result = await database.rpc("family_package_chat", {
        p_proposal: proposalId, ...(message === undefined ? {} : {p_message:message}),
      });
      if (result.error) setError(result.error.message);
      else {
        setMessages(result.data as Message[]);
        setLoaded(true);
        if (message !== undefined) setDraft("");
      }
    } catch { setError("Impossible d’accéder à la messagerie."); }
    finally { setBusy(false); }
  }

  return <details onToggle={event=>{if(event.currentTarget.open)void load();}} className="space-y-3">
    <summary className="cursor-pointer text-sm font-semibold text-primary underline">Ouvrir la conversation</summary>
    <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl bg-muted/30 p-3" aria-live="polite">
      {busy&&!loaded&&<p className="text-sm text-muted-foreground">Chargement des messages…</p>}
      {loaded&&!messages.length&&<p className="text-sm text-muted-foreground">Aucun message pour cette intervention.</p>}
      {messages.map(message=><div key={message.id} className={`flex ${message.mine?"justify-end":"justify-start"}`}><div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${message.mine?"bg-primary text-primary-foreground":"border bg-background"}`}><p className="mb-1 text-xs opacity-80">{message.mine?"Vous":"Votre contact"}</p><p className="break-words whitespace-pre-wrap">{message.body}</p></div></div>)}
    </div>
    {error&&<p className="text-sm text-destructive" role="alert">{error}</p>}
    <form className="flex flex-wrap gap-2" onSubmit={event=>{event.preventDefault();if(!busy&&draft.trim())void load(draft.trim());}}>
      <input className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-sm" aria-label="Message" placeholder="Écrire un message…" value={draft} maxLength={1500} onChange={event=>setDraft(event.target.value)}/>
      <button type="submit" className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={busy||!draft.trim()}>Envoyer</button>
      <button type="button" className="text-xs font-semibold text-primary underline" disabled={busy} onClick={()=>void load()}>Actualiser</button>
    </form>
  </details>;
}
