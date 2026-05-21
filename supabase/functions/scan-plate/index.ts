/**
 * scan-plate — plate-photo AI nutrition estimator.
 *
 * Authenticated POST endpoint. Mobile client uploads a base64-encoded
 * plate photo; this function validates auth, checks the user's free
 * quota (or subscription), forwards the image to Gemini 2.0 Flash,
 * parses the structured JSON response, decrements the counter, logs
 * the event, and returns the result to the client.
 *
 * Why Gemini Flash:
 *   - Free tier: 1,500 requests/day across all users — easily covers
 *     a 100-user beta at 2 scans/user/day with 6.7x headroom
 *   - India region available — lower latency from Bengaluru than OpenAI
 *   - Structured output via response_mime_type: "application/json"
 *   - ~$0.001/request beyond free tier (acceptable runaway cost)
 *
 * Runs on Supabase Edge Functions (Deno runtime). Deploy via:
 *   supabase functions deploy scan-plate --no-verify-jwt
 *
 * --no-verify-jwt because we do our own JWT verification below (the
 * built-in verifier rejects expired tokens with a vague 401; ours
 * returns a clearer error code for client-side handling).
 *
 * Required edge function secrets (set via `supabase secrets set ...`):
 *   GEMINI_API_KEY     - Free at https://aistudio.google.com/app/apikey
 *   SUPABASE_URL       - auto-injected by Supabase
 *   SUPABASE_SERVICE_ROLE_KEY - auto-injected by Supabase
 *
 * Failure modes returned to client:
 *   400 - bad request (no image, wrong format, image too large)
 *   401 - auth missing / invalid / expired
 *   402 - free quota exhausted, no active subscription (paywall)
 *   413 - image too large (>4MB after base64 encoding)
 *   429 - too many requests this minute
 *   503 - Gemini upstream error / quota at Google's end
 *   500 - unhandled exception (logged server-side)
 */
// @ts-expect-error: Deno-only import resolved at runtime by Supabase
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// Constraints — match these against the mobile client.
// 4MB is a safe upper bound for Gemini's request size limit (32MB)
// once base64 encoding inflates the payload by ~33%.
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// In-memory per-IP rate limiter. Edge function instances are
// reused while warm, so this catches rapid-fire abuse from the
// same IP. Cold starts reset it — acceptable for a beta.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 5; // 5 requests/min per IP
const ipBuckets = new Map<string, { count: number; firstAt: number }>();

interface ScanItem {
  name: string;
  portion_g: number | null;
  portion_ml: number | null;
  portion_pieces: number | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: number;
}

interface GeminiResponseSchema {
  confidence: number;
  items: ScanItem[];
  notes: string;
}

// Prompt deliberately specific about Indian foods so Gemini doesn't
// default to American portion sizes. The "STRICT JSON" framing keeps
// the response parseable; we use Gemini's response_schema to enforce
// it at the API level too.
const SYSTEM_PROMPT = `You are a nutrition estimation system for an India-focused fitness app called Calify AI.

Analyze the food image and identify every distinct food item visible. Return STRICT JSON only — no prose, no markdown.

For each item:
- Use Indian names where applicable (chapati, dal, sabzi, biryani, idli, dosa, etc.)
- Estimate portion size accurately based on visible volume
- Use IFCT-2017 (Indian Food Composition Tables) nutrition values for Indian foods
- Use USDA values for non-Indian foods
- Estimate conservatively if uncertain — over-estimating calories is worse than under

Return JSON in this exact shape:
{
  "confidence": 0.0 to 1.0 (overall analysis confidence),
  "items": [
    {
      "name": "Roti",
      "portion_g": 60,
      "portion_ml": null,
      "portion_pieces": 2,
      "kcal": 200,
      "protein_g": 6,
      "carbs_g": 40,
      "fat_g": 1.5,
      "confidence": 0.0 to 1.0
    }
  ],
  "notes": "Any caveats — could not estimate ghee, partial serving visible, etc."
}

If no food is visible or you cannot identify anything: {"confidence": 0, "items": [], "notes": "Reason"}`;

// Model is env-configurable so the maintainer can swap without redeploying
// the function code. Default is gemini-1.5-flash because gemini-2.0-flash
// returned HTTP 429 with "limit: 0" on the maintainer's account regardless
// of which project hosted the API key — an account/region-level free-tier
// restriction on that specific model as of 2026-05. To swap models later:
//   supabase secrets set GEMINI_MODEL=gemini-2.5-flash
// If 1.5-flash also hits limit: 0, switch to a Groq Llama Vision endpoint —
// 30 RPM / 14,400 RPD free tier, no account restrictions globally.
// @ts-expect-error: Deno global
const GEMINI_MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-1.5-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

function clientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  // GC expired entries opportunistically
  for (const [k, v] of ipBuckets) {
    if (now - v.firstAt > RATE_LIMIT_WINDOW_MS) ipBuckets.delete(k);
  }
  const bucket = ipBuckets.get(ip);
  if (!bucket) {
    ipBuckets.set(ip, { count: 1, firstAt: now });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) return false;
  bucket.count += 1;
  return true;
}

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, content-type, x-client-info',
    'Content-Type': 'application/json',
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders() });
}

// @ts-expect-error: Deno global
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const startTime = Date.now();

  // ---- Rate limit ----
  const ip = clientIp(req);
  if (!checkRateLimit(ip)) {
    return jsonResponse(
      { error: 'Too many requests. Wait a minute and try again.' },
      429,
    );
  }

  // ---- Auth ----
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing or invalid auth header.' }, 401);
  }
  const accessToken = authHeader.slice(7);

  // Use service-role client for queries (bypasses RLS — we enforce
  // user_id filtering manually).
  // @ts-expect-error: Deno global
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  // @ts-expect-error: Deno global
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  // @ts-expect-error: Deno global
  const geminiKey = Deno.env.get('GEMINI_API_KEY');

  if (!geminiKey) {
    console.error('[scan-plate] GEMINI_API_KEY not set');
    return jsonResponse({ error: 'Server misconfigured.' }, 500);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Verify the user's JWT and extract their id.
  const { data: userData, error: userError } = await adminClient.auth.getUser(accessToken);
  if (userError || !userData?.user) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401);
  }
  const userId = userData.user.id;

  // ---- Parse body ----
  let body: { imageBase64?: string; mimeType?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }
  const { imageBase64, mimeType } = body;

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return jsonResponse({ error: 'imageBase64 is required.' }, 400);
  }
  if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType)) {
    return jsonResponse(
      { error: 'mimeType must be image/jpeg, image/png, or image/webp.' },
      400,
    );
  }
  // Approximate byte size from base64 length (base64 inflates by ~33%).
  const approxBytes = (imageBase64.length * 3) / 4;
  if (approxBytes > MAX_IMAGE_BYTES) {
    return jsonResponse({ error: 'Image too large (max 4 MB).' }, 413);
  }

  // ---- Quota check ----
  // Subscription overrides quota. If user has an active subscription,
  // skip the free-quota check entirely. Otherwise read scan_usage.
  const { data: sub } = await adminClient
    .from('subscriptions')
    .select('status, current_period_end')
    .eq('user_id', userId)
    .maybeSingle();

  const hasActiveSub =
    sub?.status === 'active' &&
    sub.current_period_end &&
    new Date(sub.current_period_end) > new Date();

  if (!hasActiveSub) {
    const { data: usage } = await adminClient
      .from('scan_usage')
      .select('free_scans_remaining, period_start')
      .eq('user_id', userId)
      .maybeSingle();

    // Period rollover check: if usage.period_start is in a previous
    // month, treat free_scans_remaining as 2. The record_scan RPC
    // handles the actual reset; we just don't want to block a user
    // here just because the rollover hasn't been triggered yet.
    const currentPeriodStart = new Date();
    currentPeriodStart.setDate(1);
    currentPeriodStart.setHours(0, 0, 0, 0);
    const isStaleUsage =
      usage?.period_start && new Date(usage.period_start) < currentPeriodStart;

    // Default to 5 (per migration 0024) when no usage row yet OR the row
    // is from a previous billing period. record_scan() will create / reset
    // the row on the next successful scan; this constant just gates
    // first-scan-of-the-month behaviour.
    const remaining = usage && !isStaleUsage ? usage.free_scans_remaining : 5;
    if (remaining <= 0) {
      // Log the quota-exceeded attempt for analytics.
      await adminClient.from('scan_events').insert({
        user_id: userId,
        status: 'quota_exceeded',
        latency_ms: Date.now() - startTime,
      });
      return jsonResponse(
        {
          error: 'Free scan quota exhausted. Upgrade for unlimited scans.',
          code: 'PAYWALL',
          remaining: 0,
        },
        402,
      );
    }
  }

  // ---- Call the AI provider ----
  // Dual-provider design. Default is Groq (Llama 4 Scout / Llama Vision)
  // because Gemini's free-tier rollout has been unstable in some regions
  // — we hit "limit: 0" rejections on the maintainer's account on both
  // gemini-2.0-flash and a fresh project. Groq has 30 RPM / 14,400 RPD
  // free tier with no regional restrictions and a stable OpenAI-shaped
  // API. Provider chosen by AI_PROVIDER env var (default 'groq');
  // GEMINI_API_KEY and GROQ_API_KEY are checked at call time so missing
  // either one surfaces a clear 500 instead of an opaque crash.
  // @ts-expect-error: Deno global
  const aiProvider = (Deno.env.get('AI_PROVIDER') ?? 'groq').toLowerCase();
  // @ts-expect-error: Deno global
  const groqKey = Deno.env.get('GROQ_API_KEY');
  // @ts-expect-error: Deno global
  const groqModel = Deno.env.get('GROQ_MODEL') ?? 'meta-llama/llama-4-scout-17b-16e-instruct';

  let aiResponseText: string;
  let aiProviderTag: string;
  try {
    if (aiProvider === 'gemini') {
      if (!geminiKey) {
        return jsonResponse({ error: 'Server misconfigured (missing GEMINI_API_KEY).' }, 500);
      }
      aiProviderTag = `gemini:${GEMINI_MODEL}`;
      const geminiPayload = {
        contents: [
          {
            parts: [
              { text: SYSTEM_PROMPT },
              { inline_data: { mime_type: mimeType, data: imageBase64 } },
            ],
          },
        ],
        generationConfig: {
          response_mime_type: 'application/json',
          temperature: 0.2,
          maxOutputTokens: 2048,
        },
      };
      const geminiRes = await fetch(`${GEMINI_ENDPOINT}?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(geminiPayload),
      });
      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        console.error(`[scan-plate] Gemini ${geminiRes.status}:`, errText.slice(0, 500));
        await adminClient.from('scan_events').insert({
          user_id: userId,
          status: 'failed_ai',
          error_code: `gemini_${geminiRes.status}`,
          ai_provider: aiProviderTag,
          latency_ms: Date.now() - startTime,
        });
        return jsonResponse(
          { error: 'AI service unavailable. Try again in a moment.' },
          503,
        );
      }
      const geminiJson = await geminiRes.json();
      aiResponseText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!aiResponseText) throw new Error('Empty Gemini response');
    } else {
      // ---- Groq path (default) ----
      // OpenAI-compatible /chat/completions endpoint. Vision models on
      // Groq accept image_url with a data: URI (base64-embedded). We
      // pass the SYSTEM_PROMPT and image in a single user message with
      // the multimodal content array shape.
      if (!groqKey) {
        return jsonResponse(
          {
            error:
              'Server misconfigured. GROQ_API_KEY not set. Run: supabase secrets set GROQ_API_KEY=...',
          },
          500,
        );
      }
      aiProviderTag = `groq:${groqModel}`;
      const groqPayload = {
        model: groqModel,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: SYSTEM_PROMPT },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${imageBase64}` },
              },
            ],
          },
        ],
        // Groq supports OpenAI's structured-JSON enforcement when the
        // model declares JSON capability. For vision models that don't
        // support response_format yet, the prompt itself (with "STRICT
        // JSON only") still gets us reliable parseable output.
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 2048,
      };
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify(groqPayload),
      });
      if (!groqRes.ok) {
        const errText = await groqRes.text();
        console.error(`[scan-plate] Groq ${groqRes.status}:`, errText.slice(0, 500));
        await adminClient.from('scan_events').insert({
          user_id: userId,
          status: 'failed_ai',
          error_code: `groq_${groqRes.status}`,
          ai_provider: aiProviderTag,
          latency_ms: Date.now() - startTime,
        });
        return jsonResponse(
          { error: 'AI service unavailable. Try again in a moment.' },
          503,
        );
      }
      const groqJson = await groqRes.json();
      aiResponseText = groqJson?.choices?.[0]?.message?.content ?? '';
      if (!aiResponseText) throw new Error('Empty Groq response');
    }
  } catch (e) {
    console.error('[scan-plate] AI call threw:', e);
    await adminClient.from('scan_events').insert({
      user_id: userId,
      status: 'failed_ai',
      error_code: 'fetch_threw',
      ai_provider: aiProvider,
      latency_ms: Date.now() - startTime,
    });
    return jsonResponse({ error: 'AI service unavailable.' }, 503);
  }

  // ---- Parse AI response ----
  // Both providers can return markdown-fenced JSON if response_format
  // wasn't honoured. Strip common wrappers before parsing.
  const stripped = aiResponseText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');

  let parsed: GeminiResponseSchema;
  try {
    parsed = JSON.parse(stripped);
    if (!Array.isArray(parsed.items) || typeof parsed.confidence !== 'number') {
      throw new Error('Schema mismatch');
    }
  } catch (e) {
    console.error('[scan-plate] Parse failed:', e, stripped.slice(0, 500));
    await adminClient.from('scan_events').insert({
      user_id: userId,
      status: 'failed_parse',
      error_code: 'json_parse',
      ai_provider: aiProviderTag,
      latency_ms: Date.now() - startTime,
    });
    return jsonResponse(
      { error: 'Could not parse AI response. Try a clearer photo.' },
      500,
    );
  }

  // ---- Record the successful scan ----
  // Atomic increment via RPC — handles concurrent scans without
  // race conditions.
  const { data: usageRows } = await adminClient.rpc('record_scan', {
    p_user_id: userId,
  });
  const remaining =
    Array.isArray(usageRows) && usageRows.length > 0
      ? (usageRows[0] as { free_scans_remaining: number }).free_scans_remaining
      : 0;

  const totalKcal = parsed.items.reduce(
    (sum, it) => sum + (Number.isFinite(it.kcal) ? it.kcal : 0),
    0,
  );

  await adminClient.from('scan_events').insert({
    user_id: userId,
    status: 'success',
    items_detected: parsed.items.length,
    confidence: parsed.confidence,
    total_kcal: totalKcal,
    ai_provider: aiProviderTag,
    latency_ms: Date.now() - startTime,
  });

  return jsonResponse({
    ok: true,
    result: parsed,
    quota: {
      remaining: hasActiveSub ? null : remaining,
      hasActiveSubscription: hasActiveSub,
    },
  });
});
