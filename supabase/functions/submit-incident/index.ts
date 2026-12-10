// Supabase Edge Function: submit-incident
// Hardened public incident submission:
// - Validates ghat/zone/facility hierarchy and active operational status
// - Resolves department dynamically from departments.supported_categories
// - Supports idempotent retries via client_request_id
// - Uses DB sequence incident_code_seq for collision-free codes
// - Restricts photograph_url to validated internal storage paths

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CATEGORY_DEFAULT_MAP: Record<string, { dept: string; priority: 'P0' | 'P1' | 'P2' | 'P3' }> = {
  MEDICAL_ASSISTANCE: { dept: 'MEDICAL', priority: 'P0' },
  AMBULANCE_ASSISTANCE: { dept: 'MEDICAL', priority: 'P0' },
  STRETCHER_ASSISTANCE: { dept: 'MEDICAL', priority: 'P0' },
  BLOCKED_ENTRY_EXIT: { dept: 'CROWD', priority: 'P1' },
  BARRICADE_DAMAGE: { dept: 'CROWD', priority: 'P2' },
  DRINKING_WATER_SHORTAGE: { dept: 'WATER', priority: 'P2' },
  WATER_LEAKAGE: { dept: 'WATER', priority: 'P2' },
  GARBAGE_ACCUMULATION: { dept: 'WASTE', priority: 'P2' },
  TOILET_OVERFLOW: { dept: 'SANITATION', priority: 'P1' },
  TOILET_CLEANING: { dept: 'SANITATION', priority: 'P3' },
  FOOD_DISTRIBUTION_ISSUE: { dept: 'FOOD', priority: 'P2' },
  ACCESSIBILITY_ASSISTANCE: { dept: 'ACCESSIBILITY', priority: 'P2' },
  WHEELCHAIR_ASSISTANCE: { dept: 'ACCESSIBILITY', priority: 'P2' },
  GENERAL_INFRASTRUCTURE: { dept: 'MAINTENANCE', priority: 'P3' },
  OTHER: { dept: 'MAINTENANCE', priority: 'P3' },
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STORAGE_PATH_REGEX = /^reports\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/i;

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input.trim().toUpperCase());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return (
    'PKC-' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await req.json();
    const {
      client_request_id,
      ghat_id,
      zone_id,
      facility_id,
      category,
      description,
      photograph_url,
      reporter_latitude,
      reporter_longitude,
    } = body;

    if (!ghat_id || !UUID_REGEX.test(String(ghat_id)) || !category || !CATEGORY_DEFAULT_MAP[category]) {
      return new Response(JSON.stringify({ error: 'Invalid ghat_id or category' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (client_request_id && !UUID_REGEX.test(String(client_request_id))) {
      return new Response(JSON.stringify({ error: 'Invalid client_request_id' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. Idempotency check for weak-network retries
    if (client_request_id) {
      const { data: existing } = await supabase
        .from('incidents')
        .select('id, incident_code, category, priority, status, submitted_at, ghat_id, facility_id')
        .eq('client_request_id', client_request_id)
        .maybeSingle();

      if (existing) {
        return new Response(
          JSON.stringify({ idempotent_replay: true, incident: existing, tracking_token: null }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 2. Validate photograph path belongs to internal storage bucket
    let cleanPhotoPath: string | null = null;
    if (photograph_url) {
      const candidate = String(photograph_url).trim();
      if (!STORAGE_PATH_REGEX.test(candidate)) {
        return new Response(JSON.stringify({ error: 'Invalid photograph storage reference' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      cleanPhotoPath = candidate;
    }

    // 3. Validate ghat, zone, and facility hierarchy
    const { data: ghat } = await supabase
      .from('ghats')
      .select('id, operational_status')
      .eq('id', ghat_id)
      .maybeSingle();

    if (!ghat || ghat.operational_status === 'INACTIVE') {
      return new Response(JSON.stringify({ error: 'Selected ghat is not active' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let validatedZoneId: string | null = zone_id ? String(zone_id).trim() : null;
    if (validatedZoneId) {
      if (!UUID_REGEX.test(validatedZoneId)) {
        return new Response(JSON.stringify({ error: 'Invalid zone_id' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: zone } = await supabase
        .from('zones')
        .select('id')
        .eq('id', validatedZoneId)
        .eq('ghat_id', ghat_id)
        .maybeSingle();
      if (!zone) {
        return new Response(JSON.stringify({ error: 'Zone does not belong to selected ghat' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    let validatedFacilityId: string | null = facility_id ? String(facility_id).trim() : null;
    if (validatedFacilityId) {
      if (!UUID_REGEX.test(validatedFacilityId)) {
        return new Response(JSON.stringify({ error: 'Invalid facility_id' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: fac } = await supabase
        .from('facilities')
        .select('id, zone_id')
        .eq('id', validatedFacilityId)
        .eq('ghat_id', ghat_id)
        .maybeSingle();
      if (!fac) {
        return new Response(JSON.stringify({ error: 'Facility does not belong to selected ghat' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (!validatedZoneId) validatedZoneId = fac.zone_id;
    }

    // 4. Resolve department dynamically from configured supported_categories
    const fallback = CATEGORY_DEFAULT_MAP[category];
    const { data: configuredDept } = await supabase
      .from('departments')
      .select('id')
      .eq('active_status', true)
      .contains('supported_categories', [category])
      .limit(1)
      .maybeSingle();

    let departmentId = configuredDept?.id ?? null;
    if (!departmentId) {
      const { data: fallbackDept } = await supabase
        .from('departments')
        .select('id')
        .eq('department_code', fallback.dept)
        .maybeSingle();
      departmentId = fallbackDept?.id ?? null;
    }

    // 5. Generate collision-free incident_code via PostgreSQL sequence
    const { data: seqCode, error: seqErr } = await supabase.rpc('next_incident_code');
    if (seqErr || !seqCode) {
      throw new Error('Failed to generate incident code');
    }

    const trackingToken = generateToken();
    const tokenHash = await sha256Hex(trackingToken);

    const { data: incident, error: insertError } = await supabase
      .from('incidents')
      .insert({
        client_request_id: client_request_id || null,
        incident_code: seqCode,
        ghat_id,
        zone_id: validatedZoneId,
        facility_id: validatedFacilityId,
        department_id: departmentId,
        category,
        description: String(description ?? '').slice(0, 1000),
        photograph_url: cleanPhotoPath,
        priority: fallback.priority,
        status: 'NEW',
        tracking_token_hash: tokenHash,
        reporter_latitude:
          typeof reporter_latitude === 'number' && reporter_latitude >= -90 && reporter_latitude <= 90
            ? reporter_latitude
            : null,
        reporter_longitude:
          typeof reporter_longitude === 'number' && reporter_longitude >= -180 && reporter_longitude <= 180
            ? reporter_longitude
            : null,
      })
      .select('id, incident_code, category, priority, status, submitted_at, ghat_id, facility_id')
      .single();

    if (insertError) throw insertError;

    const { error: updateError } = await supabase.from('incident_updates').insert({
      incident_id: incident.id,
      actor_id: 'public-visitor',
      previous_status: null,
      new_status: 'NEW',
      update_description: 'Incident submitted via public QR reporting interface.',
      photograph_url: cleanPhotoPath,
    });
    if (updateError) {
      throw new Error(`Failed to record initial incident timeline: ${updateError.message}`);
    }

    if (fallback.priority === 'P0') {
      const { error: escError } = await supabase
        .from('emergency_escalations')
        .insert({
          incident_id: incident.id,
          escalation_type: category,
          acknowledgement_status: 'PENDING',
        });
      if (escError) {
        throw new Error(`Failed to create emergency escalation: ${escError.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        idempotent_replay: false,
        incident,
        tracking_token: trackingToken,
      }),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('submit-incident failure:', err);
    return new Response(JSON.stringify({ error: 'Unable to submit incident report.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
