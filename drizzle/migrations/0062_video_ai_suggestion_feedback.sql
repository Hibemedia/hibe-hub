CREATE TABLE public.video_ai_suggestion_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.video_ai_reviews(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.video_items(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  idx integer NOT NULL,
  category text NOT NULL,
  text text NOT NULL,
  verdict text NOT NULL CHECK (verdict IN ('used','useless')),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (review_id, idx)
);
CREATE INDEX video_ai_suggestion_feedback_item_idx ON public.video_ai_suggestion_feedback (item_id);
CREATE INDEX video_ai_suggestion_feedback_client_idx ON public.video_ai_suggestion_feedback (client_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_ai_suggestion_feedback TO authenticated;
GRANT ALL ON public.video_ai_suggestion_feedback TO service_role;
ALTER TABLE public.video_ai_suggestion_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HIBE manages AI suggestion feedback" ON public.video_ai_suggestion_feedback
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND user_id = auth.uid());