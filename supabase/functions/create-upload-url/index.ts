// Supabase Edge Function: create-upload-url
// Issues a scoped single-use signed upload URL for public incident photographs
// so anonymous visitors cannot upload arbitrary files or enumerate the bucket.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ALLOWED_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { content_type } = await req.json();
    const ext = ALLOWED_EXTENSIONS[String(content_type || '').toLowerCase()];
    if (!ext) {
      return new Response(
        JSON.stringify({ error: 'Only JPEG, PNG, or WebP images are allowed.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const objectPath = `reports/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await supabase.storage
      .from('incident-photos')
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      return new Response(JSON.stringify({ error: 'Unable to prepare upload slot.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        path: objectPath,
        token: data.token,
        signedUrl: data.signedUrl,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid upload request.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
