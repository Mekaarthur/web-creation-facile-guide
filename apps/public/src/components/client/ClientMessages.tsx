import { useState } from "react";
import { ConversationList } from "@/components/chat/ConversationList";
import { RealtimeChat } from "@/components/chat/RealtimeChat";
import FamilyProgramList from "@/components/FamilyProgramList";
import { familyProgramsEnabled } from "@/hooks/useClientFamilyPrograms";

export function ClientMessages({clientId}:{clientId:string}) {
  const [selected,setSelected]=useState<{bookingId:string;otherUserId:string;otherUserName:string}|null>(null);
  return <div className="space-y-5">
    <section className="rounded-2xl border bg-card p-4 sm:p-6">
      <h2 className="mb-4 text-xl font-bold">Messages des prestations individuelles</h2>
      {selected?<RealtimeChat {...selected} onClose={()=>setSelected(null)}/>:<ConversationList embedded onSelectConversation={conversation=>setSelected({
        bookingId:conversation.booking_id,otherUserId:conversation.client_id===clientId?conversation.provider_id:conversation.client_id,
        otherUserName:conversation.other_user_name,
      })}/>}
    </section>
    {familyProgramsEnabled&&<FamilyProgramList clientId={clientId} view="messages"/>}
  </div>;
}
