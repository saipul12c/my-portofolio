// Supabase Edge Function: live-ai-reply
// Generasi balasan AI Live Discussion di server: memverifikasi JWT pemanggil,
// memastikan pesan sumber miliknya & masih baru, meng-stream token dari
// endpoint situs (/api/saipul) ke klien, lalu meng-insert balasan final
// dengan service role. Klien tidak lagi mengirim isi balasan lewat RPC,
// sehingga isi balasan bot tidak bisa ditulis manual oleh klien.
//
// Deployment:
//   supabase functions deploy live-ai-reply
//   supabase secrets set SUPABASE_URL=... SUPABASE_ANON_KEY=... \
//     SUPABASE_SERVICE_ROLE_KEY=... LIVE_AI_API_URL=https://<domain-situs>
//
// LIVE_AI_API_URL wajib diisi (origin situs yang melayani POST /api/saipul
// dengan SSE). Bila kosong fungsi membalas 503 dan klien jatuh ke jalur
// SSE + RPC send_ai_reply yang sudah ada.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const encoder = new TextEncoder();

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonError(status: number, error: string) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function sseEvent(event: string, data: unknown) {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function sanitizeHistory(input: unknown) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(-10)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const record = item as Record<string, unknown>;
      const content = String(record.content || record.text || '').slice(0, 2500).trim();
      if (!content) return null;
      return { role: String(record.role || 'user').slice(0, 20), content };
    })
    .filter(Boolean);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== 'POST') return jsonError(405, 'Method not allowed');

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const upstreamApiUrl = (Deno.env.get('LIVE_AI_API_URL') || '').replace(/\/+$/, '');

  if (!supabaseUrl || !serviceKey) return jsonError(500, 'Server belum dikonfigurasi');
  if (!upstreamApiUrl) return jsonError(503, 'LIVE_AI_API_URL belum dikonfigurasi');

  const authHeader = req.headers.get('Authorization') || '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  const user = userData?.user;
  if (userErr || !user) return jsonError(401, 'Autentikasi diperlukan');

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'Body JSON tidak valid');
  }

  const sourceId = String(body.sourceId || '');
  const query = String(body.query || '').trim().slice(0, 2500);
  const history = sanitizeHistory(body.history);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sourceId)) {
    return jsonError(400, 'sourceId tidak valid');
  }
  if (!query) return jsonError(400, 'query kosong');

  const service = createClient(supabaseUrl, serviceKey);

  // Pesan sumber: milik pemanggil, masih baru (< 10 menit), channel aktif untuk AI.
  const { data: source, error: sourceErr } = await service
    .from('messages')
    .select('id, user_id, username, content, channel, created_at')
    .eq('id', sourceId)
    .maybeSingle();
  if (sourceErr || !source) return jsonError(404, 'Pesan sumber tidak ditemukan');
  if (source.user_id !== user.id) return jsonError(403, 'Hanya dapat membalas pesan sendiri');
  if (new Date(source.created_at).getTime() < Date.now() - 10 * 60 * 1000) {
    return jsonError(400, 'Pesan terlalu lama untuk dibalas AI');
  }

  const { data: channelCfgRows } = await service
    .from('system_config')
    .select('value')
    .eq('key', 'live_channels')
    .maybeSingle();
  const channelList = Array.isArray(channelCfgRows?.value) ? channelCfgRows.value : [];
  const channelCfg = channelList.find((c: { id?: string }) => c?.id === source.channel);
  if (channelCfg && channelCfg.aiEnabled === false) {
    return jsonError(403, 'AI dinonaktifkan untuk channel ini');
  }

  // Opt-out per pengguna: hormati ai_disabled pada profil pemanggil.
  const { data: callerProfile } = await service
    .from('users')
    .select('ai_disabled')
    .eq('id', user.id)
    .maybeSingle();
  if (callerProfile?.ai_disabled) {
    return jsonError(403, 'AI dinonaktifkan untuk akun Anda');
  }

  // Plafon 10 balasan AI per pengaju per jam — dihitung langsung dari pesan
  // sumber milik pemanggil (terbatas 70 menit terakhir), bukan sampel global.
  const oneHourAgoIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: ownSources } = await service
    .from('messages')
    .select('id')
    .eq('user_id', user.id)
    .gte('created_at', new Date(Date.now() - 70 * 60 * 1000).toISOString());
  const ownSourceIds = (ownSources || []).map((m: { id: string }) => m.id);
  if (ownSourceIds.length > 0) {
    const { count: ownRecent } = await service
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('username', 'Saipul AI')
      .gte('created_at', oneHourAgoIso)
      .in('reply_to->>id', ownSourceIds);
    if ((ownRecent ?? 0) >= 10) {
      return jsonError(429, 'Batas AI tercapai: maksimal 10 balasan per jam');
    }
  }

  // Panggil generator situs (SSE) dan teruskan token ke klien sambil menampung teks penuh.
  let upstream: Response;
  try {
    upstream = await fetch(`${upstreamApiUrl}/api/saipul`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({
        message: query,
        stream: true,
        style: ['concise', 'formal', 'friendly', 'technical', 'elaborate', 'empathetic', 'step-by-step'].includes(String(body.style))
          ? String(body.style)
          : 'friendly',
        history,
        // Sesi per akun+channel & konteks akun terbatas (role/level), divalidasi panjangnya.
        ...(typeof body.sessionId === 'string' && body.sessionId.trim()
          ? { sessionId: body.sessionId.trim().slice(0, 128) }
          : {}),
        ...(typeof body.accountContext === 'string' && body.accountContext.trim()
          ? { accountContext: body.accountContext.trim().slice(0, 200) }
          : {}),
        ...(body.regenerate === true
          ? {
              regenerate: true,
              previousText: String(body.previousText || '').slice(0, 2500),
              regenNonce: Number(body.regenNonce) || Date.now(),
            }
          : {}),
        ...(body.llmPrimary === true ? { llmPrimary: true } : {}),
      }),
    });
  } catch {
    return jsonError(502, 'Generator AI tidak terjangkau');
  }
  if (!upstream.ok || !upstream.body) {
    return jsonError(502, `Generator AI balas status ${upstream.status}`);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let metadata: Record<string, unknown> | null = null;
  let upstreamDone = false;

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (upstreamDone) {
        controller.close();
        return;
      }
      const { done, value } = await reader.read();
      if (done) {
        upstreamDone = true;
        const fullText = accumulated.trim().slice(0, 3000);
        if (!fullText) {
          controller.enqueue(sseEvent('error', { error: 'Jawaban AI kosong' }));
          controller.close();
          return;
        }
        // Insert/update balasan final dengan service role (satu per sumber; regenerate = update).
        const replyTo = {
          id: source.id,
          username: source.username,
          content: `${String(source.content || '').slice(0, 50)}${String(source.content || '').length > 50 ? '...' : ''}`,
        };
        const { data: existing } = await service
          .from('messages')
          .select('id')
          .eq('username', 'Saipul AI')
          .eq('reply_to->>id', source.id)
          .maybeSingle();

        let savedId: string | undefined;
        if (existing?.id) {
          const { data: updated, error: updErr } = await service
            .from('messages')
            .update({ content: fullText })
            .eq('id', existing.id)
            .select('id')
            .maybeSingle();
          if (updErr) {
            controller.enqueue(sseEvent('error', { error: updErr.message }));
            controller.close();
            return;
          }
          savedId = updated?.id;
        } else {
          const { data: inserted, error: insErr } = await service
            .from('messages')
            .insert({
              user_id: null,
              username: 'Saipul AI',
              content: fullText,
              role: 'SUPER_ADMIN',
              channel: source.channel || 'umum',
              reply_to: replyTo,
              correlation_id: `saipul-${user.id}-${crypto.randomUUID()}`,
              timestamp: Date.now(),
            })
            .select('id')
            .maybeSingle();
          if (insErr) {
            controller.enqueue(sseEvent('error', { error: insErr.message }));
            controller.close();
            return;
          }
          savedId = inserted?.id;
        }

        controller.enqueue(
          sseEvent('done', {
            fullText,
            messageId: savedId,
            via: 'edge',
            confidence: (metadata?.confidence as number | undefined) ?? null,
          }),
        );
        controller.close();
        return;
      }

      const chunkText = decoder.decode(value, { stream: true });
      buffer += chunkText;
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      let currentEvent = 'message';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith('event:')) {
          currentEvent = trimmed.slice(6).trim();
        } else if (trimmed.startsWith('data:')) {
          try {
            const parsed = JSON.parse(trimmed.slice(5).trim());
            if (currentEvent === 'token' && parsed.token !== undefined) {
              accumulated += parsed.token;
              controller.enqueue(sseEvent('token', { token: parsed.token }));
            } else if (currentEvent === 'metadata') {
              metadata = parsed;
              controller.enqueue(sseEvent('metadata', parsed));
            } else if (currentEvent === 'done') {
              accumulated = parsed.fullText || accumulated;
            }
          } catch {
            // abaikan potongan parsial
          }
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      ...corsHeaders,
    },
  });
});
