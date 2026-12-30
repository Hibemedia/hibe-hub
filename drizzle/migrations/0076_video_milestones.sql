CREATE TABLE public.video_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  threshold bigint NOT NULL,
  reached_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (video_id, threshold)
);
CREATE INDEX video_milestones_client_idx ON public.video_milestones (client_id, reached_at DESC);
GRANT SELECT ON public.video_milestones TO authenticated;
GRANT ALL ON public.video_milestones TO service_role;
ALTER TABLE public.video_milestones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own client or admin reads milestones" ON public.video_milestones FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR client_id = public.current_client_id());

ALTER TABLE public.push_prefs ADD COLUMN milestone boolean NOT NULL DEFAULT true;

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
  IF EXISTS (SELECT 1 FROM public.clients c WHERE c.id = NEW.client_id AND NOT c.video_only AND c.archived_at IS NULL)
     AND NOT EXISTS (SELECT 1 FROM public.client_push_tickets k WHERE k.client_id = NEW.client_id AND k.kind = 'milestone' AND k.created_at > now() - interval '1 hour') THEN
    PERFORM public.send_client_push_ticket('milestone', NEW.client_id, made::text);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL; -- a milestone problem must never stop the sync
END $function$;
REVOKE ALL ON FUNCTION public.note_video_milestone() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER videos_note_milestone AFTER UPDATE OF views ON public.videos
  FOR EACH ROW WHEN (OLD.views IS NOT NULL AND NEW.views > OLD.views) EXECUTE FUNCTION public.note_video_milestone();