CREATE TABLE public.closed_shoot_days (
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  shoot_date date NOT NULL,
  closed_by uuid DEFAULT auth.uid(),
  closed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, shoot_date)
);
GRANT SELECT, INSERT, DELETE ON public.closed_shoot_days TO authenticated;
GRANT ALL ON public.closed_shoot_days TO service_role;
ALTER TABLE public.closed_shoot_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage closed shoot days" ON public.closed_shoot_days FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));