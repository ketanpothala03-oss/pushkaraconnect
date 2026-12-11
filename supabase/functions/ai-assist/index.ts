// Supabase Edge Function: ai-assist
// Secure server-side gateway to OpenRouter model `meta/muse-ember-1.1:free`.
// Keeps OPENROUTER_API_KEY strictly on the server (Deno secret) and never exposes credentials to browsers.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const OPENROUTER_MODEL = 'meta/muse-ember-1.1:free';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

const ALLOWED_CATEGORIES = new Set([
  'toilet-cleaning',
  'toilet-overflow',
  'garbage-accumulation',
  'drinking-water-shortage',
  'water-leakage',
  'food-distribution',
  'barricade-damage',
  'blocked-passage',
  'lighting-electrical',
  'accessibility-help',
  'wheelchair-assistance',
  'stretcher-assistance',
  'medical-emergency',
  'ambulance-assistance',
  'infrastructure-repair',
]);

const ALLOWED_PRIORITIES = new Set(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
const IMAGE_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

function sanitizeText(value: unknown, maxLen = 800): string {
  return String(value ?? '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function isSafeImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 500_000 &&
    IMAGE_DATA_URL_REGEX.test(value.trim())
  );
}

function languageName(code: string): string {
  if (code === 'te') return 'natural conversational Andhra/Godavari Telugu';
  if (code === 'hi') return 'clear polite everyday Hindi';
  return 'clear friendly Indian English';
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const action = sanitizeText(body?.action, 40);
    const language = ['en', 'te', 'hi'].includes(body?.language) ? body.language : 'en';
    const apiKey = Deno.env.get('OPENROUTER_API_KEY') ?? '';

    if (!apiKey || apiKey.includes('your-openrouter')) {
      return new Response(
        JSON.stringify({
          configured: false,
          fallback: true,
          model: OPENROUTER_MODEL,
          message: 'OPENROUTER_API_KEY not set in Supabase secrets.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const ghatName = sanitizeText(body?.ghatContext?.ghatName || 'Godavari Pushkar Ghat', 120);
    const ghatCode = sanitizeText(body?.ghatContext?.ghatCode || 'GH-001', 24);
    const zoneName = sanitizeText(body?.ghatContext?.zoneName || '', 80);

    let messages: Array<{ role: string; content: unknown }> = [];
    let maxTokens = 1800;
    let temperature = 0.25;

    if (action === 'ask_assistant') {
      const question = sanitizeText(body?.question, 700);
      const hasImage = isSafeImageDataUrl(body?.imageDataUrl);
      if (!question && !hasImage) {
        return new Response(JSON.stringify({ error: 'question or image is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const historyItems = Array.isArray(body?.history)
        ? body.history
            .slice(-4)
            .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && m?.text)
            .map((m) => ({
              role: String(m.role),
              content: sanitizeText(m.text, 400),
            }))
        : [];

      const userParts: Array<Record<string, unknown>> = [
        {
          type: 'text',
          text: question || 'Describe what you see in this ghat photo and guide the pilgrim.',
        },
      ];
      if (hasImage) {
        userParts.push({ type: 'image_url', image_url: { url: body.imageDataUrl.trim() } });
      }

      messages = [
        {
          role: 'system',
          content:
            `You are the Pushkaralu Connect Pilgrim Help Assistant for Godavari Pushkaralu 2027 (demonstration prototype). ` +
            `Respond warmly and concisely in ${languageName(language)} (under 85 words). ` +
            `The visitor is near ${ghatCode} (${ghatName}${zoneName ? `, ${zoneName}` : ''}). ` +
            `Guide them using Pushkaralu Connect screens: Scan QR (/scan), Report a Problem (/report), Track a Report (/track), Ghat Map & Facilities (/directory), Feedback (/feedback), or Emergency Help 112 (/emergency). ` +
            `If medical urgency or danger is mentioned, clearly advise calling 112 or 108 immediately. Never invent government partnerships or unverified facts.`,
        },
        ...historyItems,
        { role: 'user', content: hasImage ? userParts : userParts[0].text },
      ];
    } else if (action === 'triage_report') {
      const description = sanitizeText(body?.description, 800);
      const hasImage = isSafeImageDataUrl(body?.imageDataUrl);

      if (!description && !hasImage) {
        return new Response(
          JSON.stringify({ error: 'Provide description text or a valid image for triage.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      temperature = 0.1;
      maxTokens = 1600;

      const userParts: Array<Record<string, unknown>> = [
        {
          type: 'text',
          text:
            `Location: ${ghatCode} (${ghatName}). Reply Language: ${languageName(language)}.\n` +
            `Visitor description: "${description || 'Inspect attached photograph only.'}"\n\n` +
            `CRITICAL SAFETY RULE: If the description or photo involves a missing/lost child, separated family member, drowning, electrocution, unconsciousness, or urgent medical distress, set priority STRICTLY to CRITICAL (and use accessibility-help for missing person or medical-emergency / ambulance-assistance).\n` +
            `Pick the single best categoryId strictly from: ${Array.from(ALLOWED_CATEGORIES).join(', ')}.\n` +
            `Pick priority strictly from: CRITICAL, HIGH, MEDIUM, LOW.\n` +
            `Return ONLY valid JSON: {"categoryId":"...","priority":"...","reason":"short 1-sentence reason in requested language"}.`,
        },
      ];

      if (hasImage) {
        userParts.push({ type: 'image_url', image_url: { url: body.imageDataUrl.trim() } });
      }

      messages = [
        {
          role: 'system',
          content:
            'You classify public festival safety, sanitation, drinking water, medical, and infrastructure incident reports accurately into JSON.',
        },
        { role: 'user', content: userParts },
      ];
    } else if (action === 'summarize_operations') {
      const statsText = sanitizeText(JSON.stringify(body?.stats ?? {}), 900);
      const hotspotsText = sanitizeText(JSON.stringify(body?.hotspots ?? []), 1400);
      messages = [
        {
          role: 'system',
          content:
            `You are an operations coordinator analyst for Pushkaralu Connect. ` +
            `Reply in ${languageName(language)} with 3 crisp actionable bullet points (under 110 words) highlighting critical emergencies, rising hotspot ghats, and worker allocation next steps using only the provided telemetry.`,
        },
        {
          role: 'user',
          content: `Metrics: ${statsText}\nRising Hotspots: ${hotspotsText}`,
        },
      ];
    } else if (action === 'explain_status') {
      const code = sanitizeText(body?.incidentCode, 40);
      const status = sanitizeText(body?.statusLabel || body?.status, 80);
      const category = sanitizeText(body?.categoryTitle, 100);
      const place = sanitizeText(body?.place, 140);
      messages = [
        {
          role: 'system',
          content:
            `Explain this incident's live status gently and clearly for an elderly pilgrim in ${languageName(language)} (2 short sentences, under 60 words). Do not claim official government agency action.`,
        },
        {
          role: 'user',
          content: `Incident ${code} for "${category}" at ${place} has status "${status}". Explain what this stage means and what happens next.`,
        },
      ];
    } else if (action === 'advise_incident') {
      const stage = sanitizeText(body?.stage || 'COORDINATOR', 30);
      const incidentSummary = sanitizeText(body?.incidentSummary, 900);
      const hasBefore = isSafeImageDataUrl(body?.beforeImageDataUrl);
      const hasAfter = isSafeImageDataUrl(body?.afterImageDataUrl);
      const userParts: Array<Record<string, unknown>> = [
        {
          type: 'text',
          text:
            stage === 'SUPERVISOR'
              ? `Role: Zone Supervisor inspecting work evidence. Details: ${incidentSummary}. Give 3 concise verification checks in ${languageName(language)} (under 85 words). Never tell them to bypass photo inspection.`
              : `Role: District Coordinator assigning field response. Details: ${incidentSummary}. Give 3 concise operational/safety actions in ${languageName(language)} (under 85 words).`,
        },
      ];
      if (hasBefore) userParts.push({ type: 'image_url', image_url: { url: body.beforeImageDataUrl.trim() } });
      if (hasAfter) userParts.push({ type: 'image_url', image_url: { url: body.afterImageDataUrl.trim() } });
      messages = [
        {
          role: 'system',
          content: 'You assist Pushkaralu Connect operations staff with crisp safety and verification checklists.',
        },
        { role: 'user', content: hasBefore || hasAfter ? userParts : userParts[0].text },
      ];
    } else if (action === 'summarize_feedback') {
      const entriesText = sanitizeText(JSON.stringify(body?.entries ?? []), 1800);
      messages = [
        {
          role: 'system',
          content:
            `Summarize visitor app feedback for administrators in ${languageName(language)} in 3 concise bullet points (top praise, top improvement request, urgent follow-up if any, under 100 words). Use only the provided entries.`,
        },
        { role: 'user', content: `Feedback entries: ${entriesText}` },
      ];
    } else if (action === 'segregate_works') {
      const worksText = sanitizeText(JSON.stringify(body?.works ?? []), 3200);
      temperature = 0.1;
      maxTokens = 2000;
      messages = [
        {
          role: 'system',
          content:
            `You are the Priority Dispatch Segregation Engine for Pushkaralu Connect.\n` +
            `Rank open incidents strictly by real human life-safety order:\n` +
            `TIER 1 (SOLVE 1ST - CRITICAL): Missing/lost child or separated person, medical emergencies, unconsciousness, drowning, electrocution, ambulance/stretcher.\n` +
            `TIER 2 (URGENT HIGH): Crowd surge, broken barricades, blocked exit, live electrical hazard.\n` +
            `TIER 3 (ESSENTIAL HIGH/MEDIUM): Drinking water outage, overflowing toilets, water flooding.\n` +
            `TIER 4 (STANDARD MEDIUM/LOW): Routine toilet cleaning, dustbins, streetlights, repairs.\n` +
            `Reply ONLY valid JSON in ${languageName(language)}: ` +
            `{"summary":"1 crisp tactical sentence","items":[{"incidentCode":"PK-...","rank":1,"priority":"CRITICAL|HIGH|MEDIUM|LOW","solveFirstTag":"SOLVE 1ST • Missing Child|SOLVE 1ST • Medical Emergency|URGENT HIGH|ESSENTIAL|ROUTINE","actionNote":"1 short action sentence"}]}`,
        },
        {
          role: 'user',
          content: `Open works list: ${worksText}`,
        },
      ];
    } else {
      return new Response(JSON.stringify({ error: 'Unsupported action' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const upstream = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': Deno.env.get('PUBLIC_APP_URL') || 'https://pushkaralu.app',
        'X-Title': 'Pushkaralu Connect',
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages,
        temperature,
        max_tokens: maxTokens,
        reasoning: { effort: 'low' },
      }),
    });

    if (!upstream.ok) {
      return new Response(
        JSON.stringify({
          configured: true,
          fallback: true,
          model: OPENROUTER_MODEL,
          error: `OpenRouter upstream returned ${upstream.status}`,
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const data = await upstream.json();
    const content = sanitizeText(data?.choices?.[0]?.message?.content || '', 1200);

    if (!content) {
      return new Response(
        JSON.stringify({
          configured: true,
          fallback: true,
          model: OPENROUTER_MODEL,
          error: 'Model returned empty content; falling back safely.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    if (action === 'segregate_works') {
      const parsed = parseJsonObject(content);
      if (!parsed || !Array.isArray(parsed?.items)) {
        return new Response(
          JSON.stringify({
            configured: true,
            fallback: true,
            model: OPENROUTER_MODEL,
            error: 'Unstructured segregation output; using safety ranking fallback.',
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          configured: true,
          fallback: false,
          model: OPENROUTER_MODEL,
          summary: sanitizeText(parsed.summary || '', 260),
          items: parsed.items.slice(0, 30),
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    if (action === 'triage_report') {
      const parsed = parseJsonObject(content);
      if (!parsed || !ALLOWED_CATEGORIES.has(String(parsed?.categoryId || ''))) {
        return new Response(
          JSON.stringify({
            configured: true,
            fallback: true,
            model: OPENROUTER_MODEL,
            error: 'Unstructured triage output; falling back safely.',
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      const categoryId = String(parsed.categoryId);
      const priority = ALLOWED_PRIORITIES.has(String(parsed?.priority || ''))
        ? String(parsed?.priority)
        : 'MEDIUM';
      const reason = sanitizeText(parsed?.reason || content, 240);

      return new Response(
        JSON.stringify({
          configured: true,
          fallback: false,
          model: OPENROUTER_MODEL,
          triage: { categoryId, priority, reason },
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify({
        configured: true,
        fallback: false,
        model: OPENROUTER_MODEL,
        reply: content,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Unexpected server error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
