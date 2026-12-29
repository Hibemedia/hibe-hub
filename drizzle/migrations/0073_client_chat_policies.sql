DROP POLICY "HIBE reads all client chats" ON public.client_chat_messages;
DROP POLICY "Clients read their own chat" ON public.client_chat_messages;
DROP POLICY "HIBE answers as HIBE" ON public.client_chat_messages;
DROP POLICY "Clients write in their own chat" ON public.client_chat_messages;
CREATE POLICY "Read client chat" ON public.client_chat_messages FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')) OR COALESCE(client_id = (select public.current_client_id()), false));
CREATE POLICY "Write client chat" ON public.client_chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (select auth.uid()) AND (
      (from_hibe AND (select public.has_role((select auth.uid()), 'admin')))
      OR (NOT from_hibe AND COALESCE(client_id = (select public.current_client_id()), false))
    )
  );

DROP POLICY "HIBE sees read marks" ON public.client_chat_reads;
DROP POLICY "Clients see their read marks" ON public.client_chat_reads;
DROP POLICY "HIBE marks read" ON public.client_chat_reads;
DROP POLICY "HIBE updates read mark" ON public.client_chat_reads;
DROP POLICY "Clients mark read" ON public.client_chat_reads;
DROP POLICY "Clients update read mark" ON public.client_chat_reads;
CREATE POLICY "See read marks" ON public.client_chat_reads FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')) OR COALESCE(client_id = (select public.current_client_id()), false));
CREATE POLICY "Add read mark" ON public.client_chat_reads FOR INSERT TO authenticated
  WITH CHECK (
    (side = 'hibe' AND (select public.has_role((select auth.uid()), 'admin')))
    OR (side = 'client' AND COALESCE(client_id = (select public.current_client_id()), false))
  );
CREATE POLICY "Move read mark" ON public.client_chat_reads FOR UPDATE TO authenticated
  USING (
    (side = 'hibe' AND (select public.has_role((select auth.uid()), 'admin')))
    OR (side = 'client' AND COALESCE(client_id = (select public.current_client_id()), false))
  )
  WITH CHECK (
    (side = 'hibe' AND (select public.has_role((select auth.uid()), 'admin')))
    OR (side = 'client' AND COALESCE(client_id = (select public.current_client_id()), false))
  );