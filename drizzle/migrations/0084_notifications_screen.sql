CREATE TABLE public.client_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  kind text NOT NULL,
  subject text NOT NULL DEFAULT '',
  item_id uuid REFERENCES public.video_items(id) ON DELETE CASCADE,
  comment_id uuid REFERENCES public.video_comments(id) ON DELETE CASCADE,
  actor_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_notifications_comment CHECK ((kind = 'hibe_comment') = (comment_id IS NOT NULL)),
  CONSTRAINT client_notifications_item CHECK (kind NOT IN ('video_ready', 'hibe_comment') OR item_id IS NOT NULL)
);
CREATE INDEX client_notifications_recent ON public.client_notifications (client_id, created_at DESC, id);
GRANT SELECT ON public.client_notifications TO authenticated;
GRANT ALL ON public.client_notifications TO service_role;
ALTER TABLE public.client_notifications ENABLE ROW LEVEL SECURITY;

-- Own account only, and a notification about a video or comment only while the client may see that video and comment.
CREATE POLICY "Clients read own account notifications" ON public.client_notifications
  FOR SELECT TO authenticated
  USING (
    COALESCE(client_id = (SELECT public.current_client_id()), false)
    AND (item_id IS NULL OR COALESCE(public.video_client_visible(item_id), false))
    AND (comment_id IS NULL OR EXISTS (
      SELECT 1 FROM public.video_comments c
      JOIN public.video_versions vv ON vv.id = c.version_id
      WHERE c.id = client_notifications.comment_id AND c.internal = false
        AND vv.version <= COALESCE(public.video_client_max_version(c.item_id), 0)
    ))
  );

CREATE TABLE public.client_notification_reads (
  notification_id uuid NOT NULL REFERENCES public.client_notifications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, user_id)
);
CREATE INDEX client_notification_reads_user ON public.client_notification_reads (user_id);
GRANT SELECT, INSERT ON public.client_notification_reads TO authenticated;
GRANT ALL ON public.client_notification_reads TO service_role;
ALTER TABLE public.client_notification_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own read marks" ON public.client_notification_reads
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Mark visible notifications read" ON public.client_notification_reads
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.client_notifications n WHERE n.id = notification_id)
  );

-- Marks the caller's visible notifications read; no ids means all of them. Runs as the caller, so the policies above decide.
CREATE FUNCTION public.mark_client_notifications_read(_ids uuid[] DEFAULT NULL) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path TO '' AS $$
  INSERT INTO public.client_notification_reads (notification_id, user_id)
  SELECT n.id, auth.uid() FROM public.client_notifications n
  WHERE auth.uid() IS NOT NULL AND (_ids IS NULL OR n.id = ANY(_ids))
  ON CONFLICT DO NOTHING
$$;
REVOKE ALL ON FUNCTION public.mark_client_notifications_read(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_client_notifications_read(uuid[]) TO authenticated;

-- The one place that writes a client notification. A problem here must never stop the change that caused it.
CREATE FUNCTION public.note_client(_client uuid, _kind text, _subject text, _item uuid, _comment uuid, _actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  DELETE FROM public.client_notifications WHERE created_at < now() - interval '90 days';
  INSERT INTO public.client_notifications (client_id, kind, subject, item_id, comment_id, actor_id)
  VALUES (_client, _kind, left(coalesce(_subject, ''), 200), _item, _comment, _actor);
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
REVOKE ALL ON FUNCTION public.note_client(uuid, text, text, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.note_client_video_ready() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF new.status = 'client_review' AND old.status IS DISTINCT FROM new.status AND new.trashed_at IS NULL THEN
    PERFORM public.note_client(new.client_id, 'video_ready', new.title, new.id, NULL, auth.uid());
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.note_client_video_ready() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER video_items_note_client AFTER UPDATE OF status ON public.video_items
  FOR EACH ROW EXECUTE FUNCTION public.note_client_video_ready();

CREATE FUNCTION public.note_client_chat() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF new.from_hibe THEN
    PERFORM public.note_client(new.client_id, 'hibe_chat',
      left(coalesce(nullif(btrim(new.body), ''), 'Bijlage: ' || coalesce(new.attachment_name, 'bestand')), 140), NULL, NULL, new.sender_id);
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.note_client_chat() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER client_chat_note_client AFTER INSERT ON public.client_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.note_client_chat();

-- Only comments HIBE wrote for the client; internal ones never get a row, and the read policy checks again.
CREATE FUNCTION public.note_client_comment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v record;
BEGIN
  IF new.internal OR new.user_id IS NULL OR NOT COALESCE(public.has_role(new.user_id, 'admin'), false) THEN RETURN NULL; END IF;
  SELECT client_id, title, trashed_at INTO v FROM public.video_items WHERE id = new.item_id;
  IF v.client_id IS NOT NULL AND v.trashed_at IS NULL THEN
    PERFORM public.note_client(v.client_id, 'hibe_comment', v.title, new.item_id, new.id, new.user_id);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.note_client_comment() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER video_comments_note_client AFTER INSERT ON public.video_comments
  FOR EACH ROW EXECUTE FUNCTION public.note_client_comment();

-- The existing client pushes (moment, posts, milestone) also become a notification in the list.
CREATE OR REPLACE FUNCTION public.send_client_push_ticket(_kind text, _client uuid, _detail text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE t uuid;
BEGIN
  PERFORM public.note_client(_client, _kind, _detail, NULL, NULL, NULL);
  DELETE FROM public.client_push_tickets WHERE created_at < now() - interval '3 days';
  INSERT INTO public.client_push_tickets (kind, client_id, detail) VALUES (_kind, _client, _detail) RETURNING id INTO t;
  PERFORM net.http_post(
    url := 'https://project--1094f6b7-1b74-424e-946e-2a00ae7157d1.lovable.app/api/public/hooks/client-push',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('ticket', t)
  );
END $$;

-- Team: an edit nobody is on gets a notification for the whole team, read as soon as someone is assigned.
CREATE OR REPLACE FUNCTION public.edits_notify() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.editor_id IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.editor_id IS DISTINCT FROM NEW.editor_id)
     AND NEW.editor_id IS DISTINCT FROM auth.uid() THEN
    INSERT INTO public.hibe_notifications (client_id, kind, video_title, actor_id, recipient_id, edit_id)
    VALUES (NEW.client_id, 'edit_assigned', NEW.title, auth.uid(), NEW.editor_id, NEW.id);
  END IF;
  IF NEW.editor_id IS NULL AND TG_OP = 'INSERT' THEN
    INSERT INTO public.hibe_notifications (client_id, kind, video_title, actor_id, edit_id)
    VALUES (NEW.client_id, 'edit_unassigned', NEW.title, auth.uid(), NEW.id);
  END IF;
  IF NEW.editor_id IS NOT NULL THEN
    UPDATE public.hibe_notifications SET read_at = now()
     WHERE edit_id = NEW.id AND kind = 'edit_unassigned' AND read_at IS NULL;
  END IF;
  RETURN NEW;
END $$;