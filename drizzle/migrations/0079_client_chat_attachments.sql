ALTER TABLE public.client_chat_messages
  ADD COLUMN attachment_path text,
  ADD COLUMN attachment_name text,
  ADD COLUMN attachment_type text,
  ADD COLUMN attachment_size bigint;

ALTER TABLE public.client_chat_messages DROP CONSTRAINT client_chat_messages_body_check;
ALTER TABLE public.client_chat_messages ADD CONSTRAINT client_chat_messages_body_check CHECK (
  char_length(btrim(body)) <= 4000 AND (char_length(btrim(body)) >= 1 OR attachment_path IS NOT NULL)
);
-- A message only ever points at a file in its own client's folder.
ALTER TABLE public.client_chat_messages ADD CONSTRAINT client_chat_messages_attachment_check CHECK (
  attachment_path IS NULL OR (
    attachment_path LIKE client_id::text || '/%'
    AND attachment_path NOT LIKE '%..%'
    AND char_length(attachment_path) <= 400
    AND attachment_name IS NOT NULL AND char_length(attachment_name) BETWEEN 1 AND 200
  )
);

CREATE POLICY "Read client chat files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'client-chat' AND (public.has_role(auth.uid(), 'admin') OR coalesce((storage.foldername(name))[1] = (public.current_client_id())::text, false)));

CREATE POLICY "Upload client chat files" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'client-chat' AND (public.has_role(auth.uid(), 'admin') OR coalesce((storage.foldername(name))[1] = (public.current_client_id())::text, false)));

CREATE OR REPLACE FUNCTION public.notify_hibe_client_chat()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF new.from_hibe THEN RETURN new; END IF;
  BEGIN
    -- One open notification per client: a second message while the first is unread adds nothing.
    IF NOT EXISTS (SELECT 1 FROM public.hibe_notifications n WHERE n.client_id = new.client_id AND n.kind = 'client_chat' AND n.read_at IS NULL) THEN
      INSERT INTO public.hibe_notifications (client_id, kind, video_title, actor_id)
      VALUES (new.client_id, 'client_chat', left(coalesce(nullif(btrim(new.body), ''), 'Bijlage: ' || coalesce(new.attachment_name, 'bestand')), 140), new.sender_id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- A notification must never stop a message.
    NULL;
  END;
  RETURN new;
END $function$;

-- Who a client talks to: first name and photo of the HIBE team, nothing else.
CREATE OR REPLACE FUNCTION public.client_chat_team()
 RETURNS TABLE(id uuid, name text, avatar_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT u.id,
         split_part(coalesce(nullif(btrim(u.first_name), ''), nullif(btrim(u.full_name), ''), split_part(u.email, '@', 1)), ' ', 1),
         u.avatar_url
  FROM public.users u
  WHERE auth.uid() IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin')
  ORDER BY 2, u.id
  LIMIT 20
$function$;
REVOKE ALL ON FUNCTION public.client_chat_team() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_chat_team() TO authenticated, service_role;