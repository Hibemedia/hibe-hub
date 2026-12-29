CREATE OR REPLACE FUNCTION public.notify_client_video_ready()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t uuid;
BEGIN
  IF new.status::text = 'client_review' AND old.status::text IS DISTINCT FROM 'client_review'
     AND new.trashed_at IS NULL AND new.archived_at IS NULL THEN
    DELETE FROM public.push_tickets WHERE created_at < now() - interval '1 day';
    INSERT INTO public.push_tickets (item_id) VALUES (new.id) RETURNING id INTO t;
    PERFORM net.http_post(
      url := 'https://project--1094f6b7-1b74-424e-946e-2a00ae7157d1.lovable.app/api/public/hooks/client-video-ready',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object('ticket', t)
    );
  END IF;
  RETURN new;
EXCEPTION WHEN OTHERS THEN
  -- A push problem must never stop a video from reaching the client.
  RETURN new;
END $$;