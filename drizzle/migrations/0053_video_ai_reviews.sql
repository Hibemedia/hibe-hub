CREATE TABLE public.video_ai_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.video_items(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES public.video_versions(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','done','failed')),
  summary text,
  suggestions jsonb NOT NULL DEFAULT '[]'::jsonb,
  error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX video_ai_reviews_version_idx ON public.video_ai_reviews (version_id, created_at DESC);
GRANT SELECT ON public.video_ai_reviews TO authenticated;
GRANT ALL ON public.video_ai_reviews TO service_role;
ALTER TABLE public.video_ai_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HIBE reads AI reviews" ON public.video_ai_reviews FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));