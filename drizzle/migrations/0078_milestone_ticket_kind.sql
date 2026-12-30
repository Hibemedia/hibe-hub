ALTER TABLE public.client_push_tickets DROP CONSTRAINT client_push_tickets_kind_check;
ALTER TABLE public.client_push_tickets ADD CONSTRAINT client_push_tickets_kind_check
  CHECK (kind IN ('moment_confirmed', 'moment_changed', 'post', 'milestone'));

CREATE OR REPLACE FUNCTION public.note_video_milestone()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE t bigint; made uuid;
BEGIN
  -- The highest line the views crossed in this update. A first fill (no earlier figure) is an import, not a milestone.
  SELECT max(x) INTO t FROM unnest(ARRAY[10000, 50000, 100000, 250000, 500000, 1000000]::bigint[]) AS x
   WHERE OLD.views < x AND NEW.views >= x;
  IF t IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.video_milestones (client_id, video_id, threshold) VALUES (NEW.client_id, NEW.id, t)
    ON CONFLICT (video_id, threshold) DO NOTHING RETURNING id INTO made;
  IF made IS NULL THEN RETURN NULL; END IF;
  -- A push problem must not undo the milestone itself.
  BEGIN
    IF EXISTS (SELECT 1 FROM public.clients c WHERE c.id = NEW.client_id AND NOT c.video_only AND c.archived_at IS NULL)
       AND NOT EXISTS (SELECT 1 FROM public.client_push_tickets k WHERE k.client_id = NEW.client_id AND k.kind = 'milestone' AND k.created_at > now() - interval '1 hour') THEN
      PERFORM public.send_client_push_ticket('milestone', NEW.client_id, made::text);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL; -- a milestone problem must never stop the sync
END $function$;
REVOKE ALL ON FUNCTION public.note_video_milestone() FROM PUBLIC, anon, authenticated;