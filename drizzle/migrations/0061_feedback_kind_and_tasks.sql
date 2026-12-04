ALTER TABLE public.video_comments ADD COLUMN kind text CHECK (kind IN ('edit','subtitle'));
ALTER TABLE public.tasks ADD COLUMN video_item_id uuid REFERENCES public.video_items(id) ON DELETE CASCADE;
CREATE INDEX tasks_video_item_idx ON public.tasks(video_item_id) WHERE video_item_id IS NOT NULL;

-- One open task per responsible person while a video is in "feedback":
-- edit comments -> feedback editor, subtitle comments -> CapCut person. Comments without a kind follow the video's round.
CREATE OR REPLACE FUNCTION public.video_feedback_tasks(_item_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v public.video_items; vid uuid; is_capcut boolean; has_edit boolean; has_sub boolean;
  edit_to uuid; sub_to uuid; p uuid; note text; targets uuid[] := '{}';
  today date := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
BEGIN
  SELECT * INTO v FROM public.video_items WHERE id = _item_id;
  IF NOT FOUND OR v.status <> 'feedback' OR v.trashed_at IS NOT NULL THEN RETURN; END IF;
  SELECT id INTO vid FROM public.video_versions WHERE item_id = _item_id AND version = v.current_version;
  is_capcut := EXISTS (SELECT 1 FROM public.video_versions WHERE item_id = _item_id AND source = 'capcut' AND upload_status = 'ready');
  SELECT coalesce(bool_or(k = 'edit'), false), coalesce(bool_or(k = 'subtitle'), false) INTO has_edit, has_sub
  FROM (SELECT coalesce(c.kind, CASE WHEN is_capcut THEN 'subtitle' ELSE 'edit' END) AS k
        FROM public.video_comments c WHERE c.version_id = vid AND NOT c.resolved) x;
  edit_to := v.editor_id;
  sub_to := coalesce(v.capcut_editor_id,
    (SELECT uploaded_by FROM public.video_versions WHERE item_id = _item_id AND source = 'capcut' AND upload_status = 'ready' ORDER BY version DESC LIMIT 1),
    v.editor_id);
  IF has_edit AND edit_to IS NOT NULL THEN targets := targets || edit_to; END IF;
  IF has_sub AND sub_to IS NOT NULL AND NOT (sub_to = ANY(targets)) THEN targets := targets || sub_to; END IF;

  -- Responsibility moved or the comments were resolved: the old person's open task goes away.
  DELETE FROM public.tasks WHERE video_item_id = _item_id AND done_at IS NULL AND NOT (assignee_id = ANY(targets));

  FOREACH p IN ARRAY targets LOOP
    note := CASE
      WHEN has_edit AND p = edit_to AND has_sub AND p = sub_to THEN 'Opmerkingen op de edit en de ondertiteling'
      WHEN has_edit AND p = edit_to THEN 'Opmerkingen op de edit'
      ELSE 'Opmerkingen op de ondertiteling' END;
    IF EXISTS (SELECT 1 FROM public.tasks WHERE video_item_id = _item_id AND assignee_id = p AND done_at IS NULL) THEN
      UPDATE public.tasks SET notes = note WHERE video_item_id = _item_id AND assignee_id = p AND done_at IS NULL AND notes IS DISTINCT FROM note;
    ELSE
      INSERT INTO public.tasks (title, notes, client_id, assignee_id, due_date, video_item_id)
      VALUES ('Feedback verwerken: ' || v.title, note, v.client_id, p, today, _item_id);
    END IF;
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.video_feedback_tasks(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.video_feedback_tasks_item()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.status = 'feedback' THEN
    PERFORM public.video_feedback_tasks(NEW.id);
  ELSIF OLD.status = 'feedback' THEN
    -- Feedback counts as processed once the video leaves the step (new version uploaded).
    UPDATE public.tasks SET done_at = now() WHERE video_item_id = NEW.id AND done_at IS NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER video_items_feedback_tasks AFTER UPDATE OF status, editor_id, capcut_editor_id ON public.video_items
FOR EACH ROW EXECUTE FUNCTION public.video_feedback_tasks_item();

CREATE OR REPLACE FUNCTION public.video_feedback_tasks_comment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.video_feedback_tasks(NEW.item_id);
  RETURN NEW;
END $$;
CREATE TRIGGER video_comments_feedback_tasks AFTER INSERT OR UPDATE OF kind, resolved ON public.video_comments
FOR EACH ROW EXECUTE FUNCTION public.video_feedback_tasks_comment();

-- The feedback mail now follows the tasks (editor and/or CapCut person), so it no longer needs a feedback editor to fire.
DO $$
DECLARE d text;
BEGIN
  IF to_regprocedure('public.notify_feedback_mail()') IS NOT NULL THEN
    d := pg_get_functiondef('public.notify_feedback_mail()'::regprocedure);
    EXECUTE regexp_replace(d, '\s+and new\.editor_id is not null', '', 'i');
  END IF;
END $$;

-- Videos already waiting in Feedback verwerken get their tasks too.
SELECT public.video_feedback_tasks(id) FROM public.video_items WHERE status = 'feedback' AND trashed_at IS NULL;