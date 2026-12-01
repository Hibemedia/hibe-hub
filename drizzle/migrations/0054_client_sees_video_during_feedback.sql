ALTER TABLE public.video_items ADD COLUMN client_feedback_version integer;
COMMENT ON COLUMN public.video_items.client_feedback_version IS 'Version the client asked changes on; while set, the client keeps seeing the video up to this version. Cleared when the video is back with the client.';

CREATE OR REPLACE FUNCTION public.video_client_visible(_item_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.video_items v WHERE v.id = _item_id
    AND v.client_id = public.current_client_id() AND v.trashed_at IS NULL
    AND (v.status IN ('client_review','approved_client','scheduled','archived') OR v.client_feedback_version IS NOT NULL))
$function$;

-- Highest version a client may see: capped while HIBE is still working on the client's feedback.
CREATE OR REPLACE FUNCTION public.video_client_max_version(_item_id uuid)
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT CASE WHEN v.status IN ('client_review','approved_client','scheduled','archived') THEN v.current_version
              ELSE COALESCE(v.client_feedback_version, 0) END
  FROM public.video_items v WHERE v.id = _item_id AND v.client_id = public.current_client_id()
$function$;
REVOKE ALL ON FUNCTION public.video_client_max_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.video_client_max_version(uuid) TO authenticated, service_role;

DROP POLICY "Clients read own visible video items" ON public.video_items;
CREATE POLICY "Clients read own visible video items" ON public.video_items FOR SELECT TO authenticated
  USING (client_id = public.current_client_id() AND trashed_at IS NULL
    AND (status IN ('client_review','approved_client','scheduled','archived') OR client_feedback_version IS NOT NULL));

DROP POLICY "Clients read visible versions" ON public.video_versions;
CREATE POLICY "Clients read visible versions" ON public.video_versions FOR SELECT TO authenticated
  USING (upload_status = 'ready' AND public.video_client_visible(item_id) AND version <= public.video_client_max_version(item_id));

CREATE OR REPLACE FUNCTION public.video_status_touch()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.status_changed_at := now();
    IF NEW.status = 'archived' AND NEW.archived_at IS NULL THEN NEW.archived_at := now(); END IF;
    -- Back with the client (or further): the client sees the current version again.
    IF NEW.status IN ('client_review','approved_client','scheduled','archived') THEN NEW.client_feedback_version := NULL; END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.video_client_action(_item_id uuid, _action text)
 RETURNS video_items LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE r public.video_items; vid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  SELECT * INTO r FROM public.video_items WHERE id = _item_id FOR UPDATE;
  IF NOT FOUND OR r.client_id IS DISTINCT FROM public.current_client_id() OR r.trashed_at IS NOT NULL THEN RAISE EXCEPTION 'Video niet gevonden'; END IF;
  IF r.status <> 'client_review' THEN RAISE EXCEPTION 'Deze video staat niet ter controle'; END IF;
  IF _action = 'approve' THEN
    UPDATE public.video_items SET status = 'approved_client' WHERE id = _item_id RETURNING * INTO r;
    INSERT INTO public.hibe_notifications (client_id, item_id, kind, video_title, actor_id) VALUES (r.client_id, r.id, 'client_approved', r.title, auth.uid());
  ELSIF _action = 'feedback' THEN
    SELECT id INTO vid FROM public.video_versions WHERE item_id = _item_id AND version = r.current_version;
    IF NOT EXISTS (SELECT 1 FROM public.video_comments WHERE version_id = vid AND internal = false AND user_id = auth.uid()) THEN
      RAISE EXCEPTION 'Plaats eerst minstens één opmerking';
    END IF;
    UPDATE public.video_items SET status = 'feedback', client_feedback_version = r.current_version WHERE id = _item_id RETURNING * INTO r;
    INSERT INTO public.hibe_notifications (client_id, item_id, kind, video_title, actor_id) VALUES (r.client_id, r.id, 'client_feedback', r.title, auth.uid());
  ELSE
    RAISE EXCEPTION 'Onbekende actie';
  END IF;
  RETURN r;
END $function$;

-- Videos the client already asked changes on and that are still in that feedback round.
UPDATE public.video_items v SET client_feedback_version = v.current_version
WHERE v.status = 'feedback' AND v.trashed_at IS NULL
  AND EXISTS (SELECT 1 FROM public.hibe_notifications n WHERE n.item_id = v.id AND n.kind = 'client_feedback'
              AND n.created_at >= v.status_changed_at - interval '10 seconds');