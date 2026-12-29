CREATE TABLE public.client_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid(),
  from_hibe boolean NOT NULL DEFAULT false,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX client_chat_messages_client_idx ON public.client_chat_messages (client_id, created_at DESC, id);
GRANT SELECT, INSERT ON public.client_chat_messages TO authenticated;
GRANT ALL ON public.client_chat_messages TO service_role;
ALTER TABLE public.client_chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "HIBE reads all client chats" ON public.client_chat_messages FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Clients read their own chat" ON public.client_chat_messages FOR SELECT TO authenticated
  USING (COALESCE(client_id = public.current_client_id(), false));
CREATE POLICY "HIBE answers as HIBE" ON public.client_chat_messages FOR INSERT TO authenticated
  WITH CHECK (from_hibe AND sender_id = auth.uid() AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Clients write in their own chat" ON public.client_chat_messages FOR INSERT TO authenticated
  WITH CHECK (NOT from_hibe AND sender_id = auth.uid() AND COALESCE(client_id = public.current_client_id(), false));

CREATE TABLE public.client_chat_reads (
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  side text NOT NULL CHECK (side IN ('hibe', 'client')),
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, side)
);
GRANT SELECT, INSERT, UPDATE ON public.client_chat_reads TO authenticated;
GRANT ALL ON public.client_chat_reads TO service_role;
ALTER TABLE public.client_chat_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "HIBE sees read marks" ON public.client_chat_reads FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Clients see their read marks" ON public.client_chat_reads FOR SELECT TO authenticated
  USING (COALESCE(client_id = public.current_client_id(), false));
CREATE POLICY "HIBE marks read" ON public.client_chat_reads FOR INSERT TO authenticated
  WITH CHECK (side = 'hibe' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "HIBE updates read mark" ON public.client_chat_reads FOR UPDATE TO authenticated
  USING (side = 'hibe' AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (side = 'hibe' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Clients mark read" ON public.client_chat_reads FOR INSERT TO authenticated
  WITH CHECK (side = 'client' AND COALESCE(client_id = public.current_client_id(), false));
CREATE POLICY "Clients update read mark" ON public.client_chat_reads FOR UPDATE TO authenticated
  USING (side = 'client' AND COALESCE(client_id = public.current_client_id(), false))
  WITH CHECK (side = 'client' AND COALESCE(client_id = public.current_client_id(), false));

CREATE OR REPLACE FUNCTION public.notify_hibe_client_chat() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF new.from_hibe THEN RETURN new; END IF;
  BEGIN
    -- One open notification per client: a second message while the first is unread adds nothing.
    IF NOT EXISTS (SELECT 1 FROM public.hibe_notifications n WHERE n.client_id = new.client_id AND n.kind = 'client_chat' AND n.read_at IS NULL) THEN
      INSERT INTO public.hibe_notifications (client_id, kind, video_title, actor_id)
      VALUES (new.client_id, 'client_chat', left(btrim(new.body), 140), new.sender_id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- A notification must never stop a message.
    NULL;
  END;
  RETURN new;
END $$;
REVOKE ALL ON FUNCTION public.notify_hibe_client_chat() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER client_chat_notify_hibe AFTER INSERT ON public.client_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_hibe_client_chat();