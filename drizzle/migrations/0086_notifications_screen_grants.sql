REVOKE ALL ON public.client_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.client_notifications TO authenticated;
REVOKE ALL ON public.client_notification_reads FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.client_notification_reads TO authenticated;