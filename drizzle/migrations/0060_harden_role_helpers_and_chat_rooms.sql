-- Role helpers: no anonymous callers.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_beheerder(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_chat_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_beheerder(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_chat_member(uuid, uuid) TO authenticated, service_role;

-- A signed-in caller only gets an answer about itself; server-side code (no signed-in user) may ask about anyone.
CREATE OR REPLACE FUNCTION public.is_beheerder(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid())
    AND public.has_role(_user_id,'admin')
    AND EXISTS (SELECT 1 FROM public.team_roles WHERE user_id = _user_id AND role = 'beheerder')
$function$;

CREATE OR REPLACE FUNCTION public.is_chat_member(_room uuid, _user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (auth.uid() IS NULL OR _user = auth.uid())
    AND public.has_role(_user,'admin')
    AND EXISTS (SELECT 1 FROM public.chat_members WHERE room_id = _room AND user_id = _user)
$function$;

-- A creator may only reach a room it made while that room has no members yet (to add the first ones).
CREATE OR REPLACE FUNCTION public.chat_room_claimable(_room uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND public.has_role(auth.uid(),'admin')
    AND EXISTS (SELECT 1 FROM public.chat_rooms r WHERE r.id = _room AND r.created_by = auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.chat_members m WHERE m.room_id = _room)
$function$;
REVOKE EXECUTE ON FUNCTION public.chat_room_claimable(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.chat_room_claimable(uuid) TO authenticated, service_role;

DROP POLICY "Members read rooms" ON public.chat_rooms;
CREATE POLICY "Members read rooms" ON public.chat_rooms FOR SELECT TO authenticated
  USING (public.is_chat_member(id, auth.uid()) OR public.chat_room_claimable(id));

DROP POLICY "Members add members" ON public.chat_members;
CREATE POLICY "Members add members" ON public.chat_members FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') AND public.has_role(user_id,'admin')
    AND (public.is_chat_member(room_id, auth.uid()) OR public.chat_room_claimable(room_id)));