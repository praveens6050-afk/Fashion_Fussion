-- Fashion Fussion AI support assistant
-- The authenticated customer message RPC and live-agent handoff remain unchanged.
-- This disables the old keyword-only auto-reply while preserving its explicit human handoff.
create or replace function public.support_bot_process_customer_message(p_ticket_id bigint, p_message text)
returns void
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
declare
  v_ticket public.support_tickets;
begin
  select * into v_ticket
    from public.support_tickets
   where id = p_ticket_id
   for update;

  if not found
     or v_ticket.channel <> 'customer_support'
     or v_ticket.status = 'closed'
     or v_ticket.support_mode <> 'bot' then
    return;
  end if;

  if public.support_message_requests_human(p_message) then
    update public.support_tickets
       set support_mode = 'human',
           handoff_requested_at = coalesce(handoff_requested_at, now()),
           handoff_reason = 'customer_requested_in_chat',
           priority = case when priority in ('low', 'normal') then 'high' else priority end,
           status = 'waiting_admin',
           sla_due_at = coalesce(sla_due_at, public.support_add_working_days(now(), 3)),
           updated_at = now()
     where id = p_ticket_id;

    insert into public.support_ticket_messages(ticket_id, sender_user_id, sender_role, message, source)
    values (
      p_ticket_id,
      null,
      'bot',
      'I’m transferring this chat to a live Customer Care agent now. You can keep this chat open; an agent will reply here when available.',
      'system'
    );
  end if;
end;
$function$;

create or replace function public.support_ai_consume_request()
returns boolean
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  return public.consume_api_rate_limit(v_uid::text, 'support_ai_request', 20, 3600);
end;
$function$;

revoke all on function public.support_ai_consume_request() from public, anon;
grant execute on function public.support_ai_consume_request() to authenticated;

create or replace function public.support_bot_save_ai_reply(p_ticket_id bigint, p_message text)
returns boolean
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_ticket public.support_tickets;
  v_message text := btrim(coalesce(p_message, ''));
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if char_length(v_message) not between 1 and 1800 then raise exception 'Invalid AI reply'; end if;

  select * into v_ticket
    from public.support_tickets
   where id = p_ticket_id
     and customer_id = v_uid
   for update;

  if not found then raise exception 'Support ticket not found'; end if;
  if v_ticket.channel <> 'customer_support'
     or v_ticket.status in ('closed', 'resolved')
     or v_ticket.support_mode <> 'bot' then
    return false;
  end if;

  if not public.consume_api_rate_limit(v_uid::text, 'support_ai_reply', 30, 3600) then
    raise exception 'Support reply limit reached. Please try again later or contact Customer Care.';
  end if;

  insert into public.support_ticket_messages(ticket_id, sender_user_id, sender_role, message, source)
  values (p_ticket_id, null, 'bot', v_message, 'system');

  update public.support_tickets
     set bot_last_replied_at = now(),
         bot_fallback_count = 0,
         status = 'waiting_customer',
         updated_at = now()
   where id = p_ticket_id;

  return true;
end;
$function$;

revoke all on function public.support_bot_save_ai_reply(bigint, text) from public, anon;
grant execute on function public.support_bot_save_ai_reply(bigint, text) to authenticated;
