CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- Callers learn only their own roles; HIBE staff (and server code without a signed-in user) may check others.
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid()
          OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'))
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

CREATE OR REPLACE FUNCTION public.visible_profiles()
 RETURNS TABLE(id uuid, name text, avatar_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT u.id, coalesce(nullif(btrim(coalesce(u.first_name,'') || ' ' || coalesce(u.last_name,'')),''), nullif(u.full_name,''), split_part(u.email,'@',1)), u.avatar_url
  FROM public.users u
  WHERE auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(),'admin') OR u.id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin')
    OR (u.client_id IS NOT NULL AND u.client_id = public.current_client_id()))
$function$;

DROP POLICY IF EXISTS "Signed-in users read avatars" ON storage.objects;
CREATE POLICY "Signed-in users read avatars" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND (
  (storage.foldername(name))[1] = (auth.uid())::text
  OR (storage.foldername(name))[1] IN (SELECT p.id::text FROM public.visible_profiles() p)
));