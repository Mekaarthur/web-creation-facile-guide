import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
type Message = { id: string; mine: boolean; body: string };

export default function FamilyPackageChat({ proposalId }: { proposalId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft,setDraft] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);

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
        if (message !== undefined) setDraft("");
      }
    } catch { setError("Impossible d’accéder à la messagerie."); }
    finally { setBusy(false); }
  }

  return <details onToggle={(event) => { if (event.currentTarget.open) void load(); }} className="space-y-2">
    <summary className="cursor-pointer text-primary underline">Messagerie</summary>
    {messages.map((message) => <p key={message.id} className="break-words">{message.mine ? "Vous" : "Votre contact"} · {message.body}</p>)}
    {error && <p role="alert">{error}</p>}
    <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void load(draft.trim()); }}>
      <input className="rounded border bg-background p-2" aria-label="Message" value={draft} maxLength={1500}
        onChange={(event) => setDraft(event.target.value)} />
      <button type="submit" className="rounded border px-3" disabled={busy || !draft.trim()}>Envoyer</button>
      <button type="button" className="underline" disabled={busy} onClick={() => void load()}>Actualiser</button>
    </form>
  </details>;
}
