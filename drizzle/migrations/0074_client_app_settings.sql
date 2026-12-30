CREATE TABLE public.push_prefs (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  new_video boolean NOT NULL DEFAULT true,
  chat boolean NOT NULL DEFAULT true,
  moment boolean NOT NULL DEFAULT true,
  post boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.push_prefs TO authenticated;
GRANT ALL ON public.push_prefs TO service_role;
ALTER TABLE public.push_prefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own push prefs" ON public.push_prefs FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Add own push prefs" ON public.push_prefs FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Change own push prefs" ON public.push_prefs FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE TABLE public.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz
);
GRANT SELECT, INSERT, DELETE ON public.account_deletion_requests TO authenticated;
GRANT ALL ON public.account_deletion_requests TO service_role;
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or all as HIBE" ON public.account_deletion_requests FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Ask for own account" ON public.account_deletion_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND handled_at IS NULL AND client_id IS NOT DISTINCT FROM (SELECT public.current_client_id()));
CREATE POLICY "Withdraw own open request" ON public.account_deletion_requests FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND handled_at IS NULL);

CREATE OR REPLACE FUNCTION public.notify_hibe_account_deletion() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  BEGIN
    IF new.client_id IS NOT NULL THEN
      INSERT INTO public.hibe_notifications (client_id, kind, video_title, actor_id)
      SELECT new.client_id, 'account_delete', coalesce(nullif(btrim(u.full_name), ''), u.email), new.user_id
      FROM public.users u WHERE u.id = new.user_id;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL; -- a notification must never stop the request
  END;
  RETURN new;
END $$;
REVOKE ALL ON FUNCTION public.notify_hibe_account_deletion() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER account_deletion_notify AFTER INSERT ON public.account_deletion_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_hibe_account_deletion();

CREATE TABLE public.client_push_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('moment_confirmed', 'moment_changed', 'post')),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz
);
CREATE INDEX client_push_tickets_recent ON public.client_push_tickets (client_id, kind, created_at DESC);
GRANT ALL ON public.client_push_tickets TO service_role;
ALTER TABLE public.client_push_tickets ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.send_client_push_ticket(_kind text, _client uuid, _detail text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE t uuid;
BEGIN
  DELETE FROM public.client_push_tickets WHERE created_at < now() - interval '3 days';
  INSERT INTO public.client_push_tickets (kind, client_id, detail) VALUES (_kind, _client, _detail) RETURNING id INTO t;
  PERFORM net.http_post(
    url := 'https://project--1094f6b7-1b74-424e-946e-2a00ae7157d1.lovable.app/api/public/hooks/client-push',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('ticket', t)
  );
END $$;
REVOKE ALL ON FUNCTION public.send_client_push_ticket(text, uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_client_moment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE was_set boolean; is_set boolean;
BEGIN
  -- The client's own edit needs no notification to the client.
  IF coalesce((SELECT public.current_client_id()) = new.client_id, false) THEN RETURN new; END IF;
  IF new.date IS NOT NULL AND new.date < current_date THEN RETURN new; END IF;
  was_set := old.status IN ('bevestigd', 'gepland');
  is_set := new.status IN ('bevestigd', 'gepland');
  IF is_set AND NOT was_set THEN
    PERFORM public.send_client_push_ticket('moment_confirmed', new.client_id, new.title);
  ELSIF new.status IN ('bevestigd', 'gepland', 'aangevraagd')
    AND (new.date IS DISTINCT FROM old.date OR new.start_time IS DISTINCT FROM old.start_time OR new.location IS DISTINCT FROM old.location) THEN
    PERFORM public.send_client_push_ticket('moment_changed', new.client_id, new.title);
  END IF;
  RETURN new;
EXCEPTION WHEN OTHERS THEN
  RETURN new; -- a push problem must never stop a change to a moment
END $$;
REVOKE ALL ON FUNCTION public.notify_client_moment() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER content_moments_notify_client AFTER UPDATE ON public.content_moments
  FOR EACH ROW EXECUTE FUNCTION public.notify_client_moment();

CREATE OR REPLACE FUNCTION public.notify_client_post() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE r record;
BEGIN
  -- Only posts of the last days count, so a first import of old posts stays silent; at most one push per client per 20 hours.
  FOR r IN
    SELECT f.client_id, count(*) AS n FROM fresh f
    WHERE f.published_at >= now() - interval '3 days'
    GROUP BY f.client_id
  LOOP
    IF NOT EXISTS (SELECT 1 FROM public.client_push_tickets t WHERE t.client_id = r.client_id AND t.kind = 'post' AND t.created_at > now() - interval '20 hours') THEN
      PERFORM public.send_client_push_ticket('post', r.client_id, r.n::text);
    END IF;
  END LOOP;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL; -- a push problem must never stop the sync
END $$;
REVOKE ALL ON FUNCTION public.notify_client_post() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER videos_notify_client_post AFTER INSERT ON public.videos
  REFERENCING NEW TABLE AS fresh FOR EACH STATEMENT EXECUTE FUNCTION public.notify_client_post();