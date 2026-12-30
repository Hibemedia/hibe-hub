CREATE TABLE public.client_month_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  month date NOT NULL CHECK (extract(day from month) = 1),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1200),
  author_id uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, month)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_month_notes TO authenticated;
GRANT ALL ON public.client_month_notes TO service_role;
ALTER TABLE public.client_month_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own client or admin reads month notes" ON public.client_month_notes FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')) OR COALESCE(client_id = (SELECT public.current_client_id()), false));
CREATE POLICY "Admins write month notes" ON public.client_month_notes FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')) AND author_id = (SELECT auth.uid()));
CREATE POLICY "Admins change month notes" ON public.client_month_notes FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')) AND author_id = (SELECT auth.uid()));
CREATE POLICY "Admins delete month notes" ON public.client_month_notes FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));