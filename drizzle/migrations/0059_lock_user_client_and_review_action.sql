CREATE OR REPLACE FUNCTION public.users_protect_tenant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Server-side code (no signed-in user) and HIBE admins may reassign; everyone else may not.
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin')
     AND (NEW.client_id IS DISTINCT FROM OLD.client_id
          OR NEW.brandid IS DISTINCT FROM OLD.brandid
          OR NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Je kunt je gekoppelde klant niet zelf wijzigen';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.users_protect_tenant() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS users_protect_tenant ON public.users;
CREATE TRIGGER users_protect_tenant BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.users_protect_tenant();

CREATE OR REPLACE FUNCTION public.review_action(_item_id uuid, _action text, _note text DEFAULT NULL::text, _storage_path text DEFAULT NULL::text)
 RETURNS review_items
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.review_items; is_admin boolean := coalesce(public.has_role(auth.uid(),'admin'), false);
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Niet ingelogd'; END IF;
  SELECT * INTO r FROM public.review_items WHERE id = _item_id FOR UPDATE;
  -- coalesce: a user without a client must be refused, not let through by a NULL comparison.
  IF NOT FOUND OR NOT coalesce(is_admin OR r.client_id = public.current_client_id(), false) THEN RAISE EXCEPTION 'Item niet gevonden'; END IF;
  IF _action IN ('approved','rejected','changes_requested') THEN
    IF r.status <> 'pending' THEN RAISE EXCEPTION 'Dit item is al beoordeeld'; END IF;
    IF _action <> 'approved' AND coalesce(btrim(_note),'') = '' THEN RAISE EXCEPTION 'Opmerking is verplicht'; END IF;
    UPDATE public.review_items SET status = _action WHERE id = _item_id RETURNING * INTO r;
  ELSIF _action = 'new_version' THEN
    IF NOT is_admin THEN RAISE EXCEPTION 'Alleen HIBE kan een nieuwe versie plaatsen'; END IF;
    IF r.status <> 'changes_requested' THEN RAISE EXCEPTION 'Alleen bij een wijzigingsverzoek'; END IF;
    UPDATE public.review_items SET status = 'pending', storage_path = coalesce(_storage_path, storage_path) WHERE id = _item_id RETURNING * INTO r;
  ELSE
    RAISE EXCEPTION 'Onbekende actie';
  END IF;
  INSERT INTO public.review_events (review_item_id, action, note, user_id) VALUES (_item_id, _action, nullif(btrim(_note),''), auth.uid());
  RETURN r;
END $function$;