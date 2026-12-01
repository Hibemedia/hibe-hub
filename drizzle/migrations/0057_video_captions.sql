CREATE TABLE public.video_captions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.video_items(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES public.video_versions(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','done','failed')),
  captions jsonb NOT NULL DEFAULT '[]'::jsonb,
  hashtags jsonb NOT NULL DEFAULT '[]'::jsonb,
  note text,
  error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX video_captions_item_idx ON public.video_captions (item_id, created_at DESC);
CREATE INDEX video_captions_version_idx ON public.video_captions (version_id);
GRANT SELECT ON public.video_captions TO authenticated;
GRANT ALL ON public.video_captions TO service_role;
ALTER TABLE public.video_captions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HIBE reads caption suggestions" ON public.video_captions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));