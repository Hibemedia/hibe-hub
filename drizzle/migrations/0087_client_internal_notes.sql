CREATE TABLE public.client_internal_notes (
  client_id uuid PRIMARY KEY REFERENCES public.clients(id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX client_internal_notes_updated_by ON public.client_internal_notes (updated_by);
REVOKE ALL ON public.client_internal_notes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.client_internal_notes TO authenticated;
GRANT ALL ON public.client_internal_notes TO service_role;
ALTER TABLE public.client_internal_notes ENABLE ROW LEVEL SECURITY;

-- HIBE only: a client never reads a note, not even the one about its own account.
CREATE POLICY "Team reads internal notes" ON public.client_internal_notes
  FOR SELECT TO authenticated USING ((SELECT COALESCE(public.has_role((SELECT auth.uid()), 'admin'), false)));
CREATE POLICY "Team writes internal notes" ON public.client_internal_notes
  FOR INSERT TO authenticated WITH CHECK ((SELECT COALESCE(public.has_role((SELECT auth.uid()), 'admin'), false)) AND updated_by = (SELECT auth.uid()));
CREATE POLICY "Team changes internal notes" ON public.client_internal_notes
  FOR UPDATE TO authenticated USING ((SELECT COALESCE(public.has_role((SELECT auth.uid()), 'admin'), false)))
  WITH CHECK ((SELECT COALESCE(public.has_role((SELECT auth.uid()), 'admin'), false)) AND updated_by = (SELECT auth.uid()));