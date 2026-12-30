CREATE TABLE public.team_push_prefs (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  client_chat boolean NOT NULL DEFAULT true,
  team_chat boolean NOT NULL DEFAULT true,
  client_video boolean NOT NULL DEFAULT true,
  assigned boolean NOT NULL DEFAULT true,
  internal_review boolean NOT NULL DEFAULT true,
  request boolean NOT NULL DEFAULT true,
  shoot_change boolean NOT NULL DEFAULT true,
  shoot_reminder boolean NOT NULL DEFAULT true,
  quiet boolean NOT NULL DEFAULT true,
  quiet_from time NOT NULL DEFAULT '19:00',
  quiet_to time NOT NULL DEFAULT '08:00',
  quiet_weekend boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.team_push_prefs TO authenticated;
GRANT ALL ON public.team_push_prefs TO service_role;
ALTER TABLE public.team_push_prefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own team push prefs" ON public.team_push_prefs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Add own team push prefs" ON public.team_push_prefs FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Change own team push prefs" ON public.team_push_prefs FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.team_push_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('hibe', 'chat', 'task', 'internal_review', 'moment_changed')),
  source_id uuid NOT NULL,
  actor_id uuid,
  bundle_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz
);
CREATE INDEX team_push_tickets_bundle_idx ON public.team_push_tickets (bundle_key, claimed_at);
GRANT ALL ON public.team_push_tickets TO service_role;
ALTER TABLE public.team_push_tickets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.team_push_state (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.team_push_state TO service_role;
ALTER TABLE public.team_push_state ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.send_team_push_ticket(_kind text, _source uuid, _actor uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE t uuid;
BEGIN
  DELETE FROM public.team_push_tickets WHERE created_at < now() - interval '3 days';
  INSERT INTO public.team_push_tickets (kind, source_id, actor_id) VALUES (_kind, _source, _actor) RETURNING id INTO t;
  PERFORM net.http_post(
    url := 'https://project--1094f6b7-1b74-424e-946e-2a00ae7157d1.lovable.app/api/public/hooks/team-push',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('ticket', t)
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.send_team_push_ticket(text, uuid, uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.team_push_hibe() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  PERFORM public.send_team_push_ticket('hibe', new.id, new.actor_id);
  RETURN new;
EXCEPTION WHEN OTHERS THEN RETURN new; -- a push problem must never stop the notification itself
END $$;
CREATE TRIGGER hibe_notifications_team_push AFTER INSERT ON public.hibe_notifications FOR EACH ROW EXECUTE FUNCTION public.team_push_hibe();

CREATE OR REPLACE FUNCTION public.team_push_chat() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  PERFORM public.send_team_push_ticket('chat', new.id, new.actor_id);
  RETURN new;
EXCEPTION WHEN OTHERS THEN RETURN new;
END $$;
CREATE TRIGGER chat_notifications_team_push AFTER INSERT ON public.chat_notifications FOR EACH ROW EXECUTE FUNCTION public.team_push_chat();

-- A task for someone else. Tasks the system makes from a client's feedback are skipped: the feedback itself is announced.
CREATE OR REPLACE FUNCTION public.team_push_task() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE actor uuid := coalesce((select auth.uid()), new.created_by);
BEGIN
  IF new.done_at IS NULL AND new.assignee_id IS DISTINCT FROM actor
     AND (TG_OP = 'INSERT' OR old.assignee_id IS DISTINCT FROM new.assignee_id)
     AND (actor IS NULL OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = actor AND r.role = 'admin')) THEN
    PERFORM public.send_team_push_ticket('task', new.id, actor);
  END IF;
  RETURN new;
EXCEPTION WHEN OTHERS THEN RETURN new;
END $$;
CREATE TRIGGER tasks_team_push AFTER INSERT OR UPDATE OF assignee_id ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.team_push_task();

-- A video arrives at the internal check: a status change, or a new upload while it already stands there.
CREATE OR REPLACE FUNCTION public.team_push_internal_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE actor uuid;
BEGIN
  IF new.status::text = 'internal_review' AND new.trashed_at IS NULL AND new.archived_at IS NULL AND new.current_version > 0
     AND (old.status::text IS DISTINCT FROM 'internal_review' OR old.current_version IS DISTINCT FROM new.current_version) THEN
    actor := coalesce((select auth.uid()), (SELECT v.uploaded_by FROM public.video_versions v WHERE v.item_id = new.id ORDER BY v.version DESC LIMIT 1));
    PERFORM public.send_team_push_ticket('internal_review', new.id, actor);
  END IF;
  RETURN new;
EXCEPTION WHEN OTHERS THEN RETURN new;
END $$;
CREATE TRIGGER video_items_team_push AFTER UPDATE OF status, current_version ON public.video_items FOR EACH ROW EXECUTE FUNCTION public.team_push_internal_review();

CREATE OR REPLACE FUNCTION public.team_push_moment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF (new.date IS DISTINCT FROM old.date OR new.start_time IS DISTINCT FROM old.start_time OR new.location IS DISTINCT FROM old.location)
     AND (new.date IS NULL OR new.date >= current_date) THEN
    PERFORM public.send_team_push_ticket('moment_changed', new.id, (select auth.uid()));
  END IF;
  RETURN new;
EXCEPTION WHEN OTHERS THEN RETURN new;
END $$;
CREATE TRIGGER content_moments_team_push AFTER UPDATE OF date, start_time, location ON public.content_moments FOR EACH ROW EXECUTE FUNCTION public.team_push_moment();