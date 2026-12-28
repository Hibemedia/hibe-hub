CREATE TABLE public.website_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
 email text NOT NULL CHECK (char_length(email) <= 254),
 phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 60),
 company text NOT NULL DEFAULT '' CHECK (char_length(company) <= 200),
 kind text NOT NULL CHECK (kind IN ('contact','quote')),
 message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 10000),
 source text NOT NULL DEFAULT '' CHECK (char_length(source) <= 500),
 status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','done')),
 external_id text NOT NULL UNIQUE CHECK (char_length(external_id) BETWEEN 1 AND 200)
);
REVOKE ALL ON public.website_requests FROM anon, authenticated;
GRANT SELECT ON public.website_requests TO authenticated;
GRANT UPDATE (status) ON public.website_requests TO authenticated;
GRANT ALL ON public.website_requests TO service_role;
ALTER TABLE public.website_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY website_requests_read ON public.website_requests FOR SELECT TO authenticated USING (public.is_beheerder(auth.uid()));
CREATE POLICY website_requests_update ON public.website_requests FOR UPDATE TO authenticated USING (public.is_beheerder(auth.uid())) WITH CHECK (public.is_beheerder(auth.uid()));
CREATE INDEX website_requests_created_idx ON public.website_requests (created_at DESC, id DESC);
CREATE INDEX website_requests_status_created_idx ON public.website_requests (status, created_at DESC, id DESC);