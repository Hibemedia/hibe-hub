import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createHandler } from './handler.ts';

Deno.serve(createHandler({
  corsHeaders,
  getKey: () => Deno.env.get('HIBE_SPACE_KEY'),
  fetch: (input, init) => fetch(input, init),
  authenticate: async (authorization) => {
    const local = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await local.auth.getUser(authorization.replace(/^Bearer\s+/i, ''));
    if (error || !data.user) return { userId: null, isAdmin: false };
    const { data: isAdmin, error: roleError } = await local.rpc('has_role', { _user_id: data.user.id, _role: 'admin' });
    return { userId: data.user.id, isAdmin: !roleError && isAdmin === true };
  },
}));
