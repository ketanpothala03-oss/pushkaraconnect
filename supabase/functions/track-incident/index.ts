// Supabase Edge Function: track-incident
// Verifies unauthenticated public tracking request using incident_code + SHA-256(tracking_token)
// and issues short-lived signed URLs for private bucket photos.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input.trim().toUpperCase());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function resolveSignedPhoto(
  supabase: ReturnType<typeof createClient>,
  pathOrUrl: string | null
): Promise<string | null> {
  if (!pathOrUrl) return null;
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const { data } = await supabase.storage
    .from('incident-photos')
    .createSignedUrl(pathOrUrl, 300);
  return data?.signedUrl ?? null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { incident_code, tracking_token } = await req.json();
    if (!incident_code || !tracking_token) {
      return new Response(JSON.stringify({ error: 'incident_code and tracking_token are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const tokenHash = await sha256Hex(String(tracking_token));
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: incident, error } = await supabase
      .from('incidents')
      .select(`
        id, incident_code, category, description, photograph_url, priority, status,
        submitted_at, verified_at, resolved_at,
        ghats(ghat_code, name),
        zones(zone_code, name),
        facilities(facility_code, facility_name),
        departments(department_name)
      `)
      .eq('incident_code', String(incident_code).trim().toUpperCase())
      .eq('tracking_token_hash', tokenHash)
      .single();

    if (error || !incident) {
      return new Response(JSON.stringify({ error: 'Invalid incident code or tracking token' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: updates } = await supabase
      .from('incident_updates')
      .select('id, previous_status, new_status, update_description, photograph_url, created_at')
      .eq('incident_id', incident.id)
      .order('created_at', { ascending: true });

    const signedIncidentPhoto = await resolveSignedPhoto(supabase, incident.photograph_url);
    const resolvedUpdates = await Promise.all(
      (updates ?? []).map(async (u) => ({
        ...u,
        photograph_url: await resolveSignedPhoto(supabase, u.photograph_url),
      }))
    );

    return new Response(
      JSON.stringify({
        incident: { ...incident, photograph_url: signedIncidentPhoto },
        updates: resolvedUpdates,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('track-incident failure:', err);
    return new Response(JSON.stringify({ error: 'Unable to verify tracking request.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
