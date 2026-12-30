ALTER TABLE public.team_push_tickets DROP CONSTRAINT team_push_tickets_kind_check;
ALTER TABLE public.team_push_tickets ADD CONSTRAINT team_push_tickets_kind_check CHECK (kind IN ('hibe', 'chat', 'task', 'internal_review', 'moment_changed', 'client_chat'));

CREATE OR REPLACE FUNCTION public.team_push_client_chat() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT new.from_hibe THEN
    PERFORM public.send_team_push_ticket('client_chat', new.id, new.sender_id);
  END IF;
  RETURN new;
EXCEPTION WHEN OTHERS THEN RETURN new; -- a push problem must never stop a message
END $$;
CREATE TRIGGER client_chat_messages_team_push AFTER INSERT ON public.client_chat_messages FOR EACH ROW EXECUTE FUNCTION public.team_push_client_chat();