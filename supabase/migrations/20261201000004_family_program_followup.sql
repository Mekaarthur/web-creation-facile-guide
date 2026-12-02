create table public.family_package_messages (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.family_package_proposals(id),
  sender_id uuid not null references auth.users(id),
  body text not null check(length(body) between 1 and 1500),
  created_at timestamptz not null default now()
);
create index family_package_chat_order on public.family_package_messages(proposal_id,created_at desc);
alter table public.family_package_messages enable row level security;
revoke all on public.family_package_messages from anon, authenticated;

create function public.family_package_chat(p_proposal uuid,p_message text default null)
returns table(id uuid,mine boolean,body text,created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null or not exists(
    select 1 from public.family_package_proposals o join public.family_program_visits v on v.id=o.visit_id
    join public.family_programs f on f.id=v.program_id join public.providers p on p.id=o.provider_id
    where o.id=p_proposal and o.status='accepted' and v.provider_id=o.provider_id
      and v.status in ('assigned','completed') and f.status in ('confirmed','completed')
      and actor in (p.user_id,f.client_id)
  ) then raise exception 'Conversation indisponible'; end if;
  if p_message is not null then
    insert into public.family_package_messages(proposal_id,sender_id,body) values(p_proposal,actor,trim(p_message));
  end if;
  return query select m.id,m.sender_id=actor,m.body,m.created_at from (
    select x.* from public.family_package_messages x where x.proposal_id=p_proposal
    order by x.created_at desc,x.id desc limit 100
  ) m order by m.created_at,m.id;
end
$$;

create function public.my_family_package_contacts()
returns table(visit_id uuid,proposal_id uuid,provider_name text)
language sql stable security definer set search_path = '' as $$
  select v.id,o.id,coalesce(nullif(p.business_name,''),'Intervenant confirmé')
  from public.family_program_visits v join public.family_programs f on f.id=v.program_id
  join public.family_package_proposals o on o.visit_id=v.id and o.status='accepted' and o.provider_id=v.provider_id
  join public.providers p on p.id=o.provider_id
  where f.client_id=auth.uid() and f.status in ('confirmed','completed') and v.status in ('assigned','completed')
$$;

create table public.family_package_changes (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.family_programs(id),
  visit_id uuid references public.family_program_visits(id),
  kind text not null check(kind in ('reschedule','exchange','cancel','incident')),
  body text not null check(length(body) between 1 and 1500),
  status text not null default 'pending' check(status in ('pending','handled','declined')),
  decision text check(length(decision) between 1 and 1500),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index family_package_changes_program on public.family_package_changes(program_id,created_at desc);
create unique index family_package_one_open_exchange on public.family_package_changes(program_id)
  where kind='exchange' and status='pending';
alter table public.family_package_changes enable row level security;
revoke all on public.family_package_changes from anon, authenticated;
grant select on public.family_package_changes to authenticated;
create policy family_package_changes_read on public.family_package_changes for select to authenticated
  using(exists(select 1 from public.family_programs p where p.id=program_id));

create function public.request_family_package_change(p_program uuid,p_visit uuid,p_kind text,p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  visit public.family_program_visits%rowtype;
  change_id uuid;
begin
  select * into program from public.family_programs f where f.id=p_program and f.client_id=auth.uid() for update;
  if not found or program.status='cancelled' then raise exception 'Programme indisponible'; end if;
  if p_visit is not null then
    select * into visit from public.family_program_visits v where v.id=p_visit and v.program_id=p_program;
    if not found then raise exception 'Visite introuvable'; end if;
  end if;
  if p_kind in ('reschedule','exchange') and (p_visit is null or visit.status not in ('pending','assigned') or visit.starts_at<=now())
    then raise exception 'Sélectionnez une visite à venir'; end if;
  if p_kind='exchange' and visit.starts_at<now()+interval '72 hours'
    then raise exception 'Demandez votre échange au moins 72 h avant la visite'; end if;
  insert into public.family_package_changes(program_id,visit_id,kind,body)
    values(p_program,p_visit,p_kind,trim(p_body)) returning id into change_id;
  return change_id;
end
$$;

-- Staff can record its response. This does not move a visit or issue a refund.
create function public.resolve_family_package_request(p_change uuid,p_decline boolean,p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  if p_decline is null or coalesce(length(trim(p_decision)),0) not between 1 and 1500 then raise exception 'Saisissez une réponse'; end if;
  update public.family_package_changes set status=case when p_decline then 'declined' else 'handled' end,
    decision=trim(p_decision),decided_at=now(),decided_by=auth.uid() where id=p_change and status='pending';
  if not found then raise exception 'Demande déjà traitée ou introuvable'; end if;
end
$$;

revoke all on function public.family_package_chat(uuid,text),public.my_family_package_contacts(),
  public.request_family_package_change(uuid,uuid,text,text),public.resolve_family_package_request(uuid,boolean,text) from public;
grant execute on function public.family_package_chat(uuid,text),public.my_family_package_contacts(),
  public.request_family_package_change(uuid,uuid,text,text),public.resolve_family_package_request(uuid,boolean,text) to authenticated;

create function public.my_family_package_provider_chats()
returns table(proposal_id uuid)
language sql stable security definer set search_path = '' as $$
  select o.id from public.family_package_proposals o join public.family_program_visits v on v.id=o.visit_id
  join public.family_programs f on f.id=v.program_id join public.providers p on p.id=o.provider_id
  where p.user_id=auth.uid() and o.status='accepted' and v.provider_id=o.provider_id
    and v.status in ('assigned','completed') and f.status in ('confirmed','completed')
$$;
revoke all on function public.my_family_package_provider_chats() from public;
grant execute on function public.my_family_package_provider_chats() to authenticated;

revoke all on function public.family_package_chat(uuid,text),
  public.my_family_package_contacts(),
  public.request_family_package_change(uuid,uuid,text,text),
  public.resolve_family_package_request(uuid,boolean,text),
  public.my_family_package_provider_chats()
  from anon;
