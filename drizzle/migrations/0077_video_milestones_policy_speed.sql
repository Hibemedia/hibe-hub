DROP POLICY "Own client or admin reads milestones" ON public.video_milestones;
CREATE POLICY "Own client or admin reads milestones" ON public.video_milestones FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')) OR client_id = (select public.current_client_id()));