ALTER TABLE public.video_items ADD COLUMN IF NOT EXISTS client_review_at timestamptz;

UPDATE public.video_items v SET client_review_at = v.status_changed_at
WHERE v.client_review_at IS NULL AND (
  v.status IN ('client_review','approved_client','scheduled','archived')
  OR v.client_feedback_version IS NOT NULL
  OR EXISTS (SELECT 1 FROM public.hibe_notifications n WHERE n.item_id = v.id AND n.kind IN ('client_feedback','client_approved'))
);

CREATE OR REPLACE FUNCTION public.video_status_touch()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.status_changed_at := now();
    IF NEW.status = 'archived' AND NEW.archived_at IS NULL THEN NEW.archived_at := now(); END IF;
    -- Back with the client (or further): the client sees the current version again.
    IF NEW.status IN ('client_review','approved_client','scheduled','archived') THEN NEW.client_feedback_version := NULL; END IF;
  END IF;
  -- Remember that the video has been with the client: processed feedback then returns straight to the client.
  IF NEW.status = 'client_review' AND NEW.client_review_at IS NULL THEN NEW.client_review_at := now(); END IF;
  RETURN NEW;
END $function$;