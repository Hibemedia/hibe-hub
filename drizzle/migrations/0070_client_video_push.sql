CREATE TABLE public.push_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('ios', 'android')),
  token text NOT NULL UNIQUE CHECK (length(token) BETWEEN 16 AND 512),
  bundle_id text NOT NULL CHECK (bundle_id ~ '^[A-Za-z0-9.-]{3,155}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_devices_user_id_idx ON public.push_devices (user_id);
GRANT ALL ON public.push_devices TO service_role;
ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: phones go through the two functions below, the sender uses the service role.

-- A single-use proof that the database itself asked for a push; the id is random and only the trigger makes one.
CREATE TABLE public.push_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.video_items(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_tickets_item_id_idx ON public.push_tickets (item_id);
GRANT ALL ON public.push_tickets TO service_role;
ALTER TABLE public.push_tickets ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.register_push_device(p_platform text, p_token text, p_bundle_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = '42501'; END IF;
  -- A phone belongs to whoever signed in on it last.
  INSERT INTO public.push_devices (user_id, platform, token, bundle_id)
  VALUES (auth.uid(), p_platform, p_token, p_bundle_id)
  ON CONFLICT (token) DO UPDATE
    SET user_id = excluded.user_id, platform = excluded.platform, bundle_id = excluded.bundle_id, last_seen_at = now();
END $$;
REVOKE ALL ON FUNCTION public.register_push_device(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_device(text, text, text) TO authenticated;

CREATE FUNCTION public.unregister_push_device(p_token text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.push_devices WHERE token = p_token AND user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.unregister_push_device(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unregister_push_device(text) TO authenticated;

CREATE FUNCTION public.notify_client_video_ready()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t uuid;
BEGIN
  IF new.status::text = 'client_review' AND old.status::text IS DISTINCT FROM 'client_review'
     AND new.trashed_at IS NULL AND new.archived_at IS NULL THEN
    DELETE FROM public.push_tickets WHERE created_at < now() - interval '1 day';
    INSERT INTO public.push_tickets (item_id) VALUES (new.id) RETURNING id INTO t;
    PERFORM net.http_post(
      url := 'https://zokuetwtswlicalyvgqd.supabase.co/functions/v1/notify-client-video',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object('ticket', t)
    );
  END IF;
  RETURN new;
EXCEPTION WHEN OTHERS THEN
  -- A push problem must never stop a video from reaching the client.
  RETURN new;
END $$;
REVOKE ALL ON FUNCTION public.notify_client_video_ready() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER video_items_notify_client
AFTER UPDATE OF status ON public.video_items
FOR EACH ROW EXECUTE FUNCTION public.notify_client_video_ready();