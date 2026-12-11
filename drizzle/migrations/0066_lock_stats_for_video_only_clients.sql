DROP POLICY "Users read own client stats" ON public.daily_stats;
CREATE POLICY "Users read own client stats" ON public.daily_stats FOR SELECT TO authenticated
USING (
  client_id IN (SELECT c.id FROM public.clients c WHERE c.id = (SELECT public.current_client_id()) AND NOT c.video_only)
  OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
);

DROP POLICY "Users read own client videos" ON public.videos;
CREATE POLICY "Users read own client videos" ON public.videos FOR SELECT TO authenticated
USING (
  client_id IN (SELECT c.id FROM public.clients c WHERE c.id = (SELECT public.current_client_id()) AND NOT c.video_only)
  OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))
);