CREATE TABLE public.client_invite_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  max_uses integer NOT NULL DEFAULT 10,
  used_count integer NOT NULL DEFAULT 0
);
CREATE INDEX client_invite_links_client_id_idx ON public.client_invite_links (client_id);
GRANT SELECT ON public.client_invite_links TO authenticated;
GRANT ALL ON public.client_invite_links TO service_role;
ALTER TABLE public.client_invite_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Beheerders read invite links" ON public.client_invite_links
  FOR SELECT TO authenticated USING (public.is_beheerder(auth.uid()));

CREATE OR REPLACE FUNCTION public.claim_invite_link(_token text)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.client_invite_links SET used_count = used_count + 1
  WHERE token = _token AND revoked_at IS NULL AND expires_at > now() AND used_count < max_uses
  RETURNING client_id
$$;
CREATE OR REPLACE FUNCTION public.release_invite_link(_token text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.client_invite_links SET used_count = greatest(used_count - 1, 0) WHERE token = _token
$$;
REVOKE ALL ON FUNCTION public.claim_invite_link(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_invite_link(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_invite_link(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_invite_link(text) TO service_role;