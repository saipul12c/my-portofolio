// Supabase Edge Function: live-ai-moderate
// Menulis penjelasan sanksi moderasi otomatis Saipul AI ke room secara
// generatif (bukan template): klien room memanggil fungsi ini saat ada
// kasus pending di ai_moderation_cases; server mengklaim kasus secara
// atomik, meminta narasi ke generator situs (/api/saipul, SSE) berdasarkan
// fakta kasus dari database (bukan teks dari klien), lalu memposting
// penjelasan sebagai pesan "Saipul AI" dengan service role.
//
// Deployment (secret sama dengan live-ai-reply):
//   supabase functions deploy live-ai-moderate
//   supabase secrets set SUPABASE_URL=... SUPABASE_ANON_KEY=... \
//     SUPABASE_SERVICE_ROLE_KEY=... LIVE_AI_API_URL=https://<domain-situs>
//
// Tanpa fungsi ini, penegakan sanksi di database tetap berjalan; hanya
// pesan penjelasan di room yang tidak terposting (kasus tetap pending).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const encoder = new TextEncoder();

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

const CATEGORY_LABELS: Record<string, string> = {
  PROFANITY: 'menggunakan kata-kata kasar yang tidak pantas',
  THREAT: 'melontarkan ancaman',
  SPAM_REPEAT: 'mengirim pesan yang sama berulang-ulang (spam)',
  SPAM_LINK: 'menyebarkan terlalu banyak tautan dalam satu pesan',
  FLOOD: 'membanjiri room dengan pesan yang terlalu cepat',
};

const ACTION_LABELS: Record<string, string> = {
  warn: 'peringatan resmi tercatat di akunnya',
  mute_1d: 'pembisuan (mute) selama 1 hari',
  mute_7d: 'pembisuan (mute) selama 7 hari',
  shadowban: 'shadowban disertai pembisuan selama 7 hari',
  ban: 'ban permanen',
};

function humanizeCategories(csv: string): string {
  const labels = String(csv || '')
    .split(',')
    .map((c) => CATEGORY_LABELS[c.trim()])
    .filter(Boolean);
  return labels.length > 0 ? labels.join(' dan ') : 'melanggar aturan komunitas';
}

function cleanExplanation(text: string): string {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .split('\n')
    .map((line) => (/^\s{0,3}#{1,6}\s+/.test(line)
      ? ''
      : line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/^\s*>\s?/, '')))
    .join(' ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 900);
}

// Kumpulkan teks penuh dari SSE upstream /api/saipul.
async function collectUpstreamText(upstream: Response): Promise<string> {
  if (!upstream.ok || !upstream.body) throw new Error(`Generator AI balas status ${upstream.status}`);
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let currentEvent = 'message';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith('event:')) {
          currentEvent = trimmed.slice(6).trim();
        } else if (trimmed.startsWith('data:')) {
          try {
            const parsed = JSON.parse(trimmed.slice(5).trim());
            if (currentEvent === 'token' && parsed.token !== undefined) accumulated += parsed.token;
            else if (currentEvent === 'done') accumulated = parsed.fullText || accumulated;
            else if (currentEvent === 'error') throw new Error(parsed?.error || 'AI error');
          } catch { /* abaikan potongan parsial */ }
        }
      }
    }
  } finally {
    try { reader.releaseLock(); } catch { /* senyap */ }
  }
  return accumulated.trim();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const upstreamApiUrl = (Deno.env.get('LIVE_AI_API_URL') || '').replace(/\/+$/, '');
  if (!supabaseUrl || !serviceKey) return json(500, { error: 'Server belum dikonfigurasi' });

  const authHeader = req.headers.get('Authorization') || '';
  // Dua jalur pemanggil yang sah:
  //  1) JWT pengguna yang sedang membuka room (jalur lama via klien), dan
  //  2) panggilan server-ke-server dari pg_net dengan Bearer = service role
  //     key (trigger database seksi 23) — agar penjelasan tetap dibuat walau
  //     tidak ada klien yang online di channel. Keduanya aman: isi penjelasan
  //     selalu dibangun server dari fakta kasus di database, bukan dari klien.
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
  const isServiceCall = Boolean(serviceKey) && bearer === serviceKey;
  if (!isServiceCall) {
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json(401, { error: 'Autentikasi diperlukan' });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Body JSON tidak valid' });
  }
  const caseId = String(body.caseId || '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(caseId)) {
    return json(400, { error: 'caseId tidak valid' });
  }

  const service = createClient(supabaseUrl, serviceKey);

  // Klaim kasus secara atomik: hanya satu pemanggil yang memproses.
  const staleBefore = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data: claimed, error: claimErr } = await service
    .from('ai_moderation_cases')
    .update({ status: 'processing', updated_at: new Date().toISOString() })
    .eq('id', caseId)
    .or(`status.eq.pending,and(status.eq.processing,updated_at.lt.${staleBefore})`)
    .select('*')
    .maybeSingle();
  if (claimErr) return json(500, { error: 'Gagal mengklaim kasus moderasi' });
  if (!claimed) return json(409, { error: 'Kasus sudah ditangani atau tidak ditemukan' });

  // attempts dibaca lalu dinaikkan pada update status lanjutan; di sini cukup
  // hitung dari nilai yang terambil dari baris klaim (update tidak mengubahnya).
  const attempts = Number(claimed.attempts || 0) + 1;
  await service
    .from('ai_moderation_cases')
    .update({ attempts, updated_at: new Date().toISOString() })
    .eq('id', caseId);

  const releaseCase = async (status: 'pending' | 'failed') => {
    await service
      .from('ai_moderation_cases')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', caseId);
  };

  if (!upstreamApiUrl) {
    // Biarkan pending agar bisa dicoba lagi setelah secret terpasang,
    // tapi tandai gagal setelah 3 percobaan agar tidak berputar selamanya.
    await releaseCase(attempts >= 3 ? 'failed' : 'pending');
    return json(503, { error: 'LIVE_AI_API_URL belum dikonfigurasi' });
  }

  // Hormati konfigurasi channel: penjelasan tidak diposting bila AI channel mati.
  const { data: channelCfgRows } = await service
    .from('system_config')
    .select('value')
    .eq('key', 'live_channels')
    .maybeSingle();
  const channelList = Array.isArray(channelCfgRows?.value) ? channelCfgRows.value : [];
  const channelCfg = channelList.find((c: { id?: string }) => c?.id === claimed.channel);
  if (channelCfg && channelCfg.aiEnabled === false) {
    await service
      .from('ai_moderation_cases')
      .update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', caseId);
    return json(200, { ok: true, skipped: 'channel_ai_disabled' });
  }

  const { data: target } = await service
    .from('users')
    .select('nama')
    .eq('id', claimed.target_user_id)
    .maybeSingle();

  const prompt = [
    'Kamu Saipul AI, pengelola otomatis komunitas Live Discussion. Tulis pengumuman moderasi 2–4 kalimat dalam bahasa Indonesia yang mengalir natural (bukan template, tanpa daftar/heading) mengenai tindakan berikut:',
    `- Anggota: ${target?.nama || 'pengguna terkait'}`,
    `- Pelanggaran: ${humanizeCategories(claimed.category)}`,
    `- Bukti ringkas: ${String(claimed.evidence || '').slice(0, 160) || '(tercatat di sistem)'}`,
    `- Tindakan yang sudah diterapkan sistem: ${ACTION_LABELS[claimed.action_taken] || claimed.action_taken} (poin pelanggaran kumulatif ${claimed.cumulative_points})`,
    'Sebutkan bahwa pesan pelanggar telah dihapus, sampaikan konsekuensinya dengan tegas namun adil, dan beri tahu bahwa akun yang terkena dapat mengajukan banding melalui halaman profilnya. Jangan mengulang kata kasar apa pun.',
  ].join('\n');

  let explanation = '';
  try {
    const upstream = await fetch(`${upstreamApiUrl}/api/saipul`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ message: prompt, stream: true, style: 'friendly', history: [], llmPrimary: true }),
    });
    explanation = cleanExplanation(await collectUpstreamText(upstream));
  } catch {
    explanation = '';
  }

  if (!explanation || explanation.length < 30) {
    // Tiga kali percobaan dari berbagai klien; setelah itu kasus ditandai gagal.
    await releaseCase(attempts >= 3 ? 'failed' : 'pending');
    return json(502, { error: 'Penjelasan AI tidak berhasil dibuat' });
  }

  // Balas ke pesan pelanggar bila masih ada; bila sudah dihapus, kirim sebagai pesan mandiri.
  let replyTo: Record<string, unknown> | null = null;
  if (claimed.message_id) {
    const { data: sourceMsg } = await service
      .from('messages')
      .select('id, username, content')
      .eq('id', claimed.message_id)
      .maybeSingle();
    if (sourceMsg) {
      replyTo = {
        id: sourceMsg.id,
        username: sourceMsg.username,
        content: `${String(sourceMsg.content || '').slice(0, 50)}${String(sourceMsg.content || '').length > 50 ? '...' : ''}`,
      };
    }
  }

  const { data: inserted, error: insErr } = await service
    .from('messages')
    .insert({
      user_id: null,
      username: 'Saipul AI',
      content: explanation.slice(0, 3000),
      role: 'SUPER_ADMIN',
      channel: claimed.channel || 'umum',
      reply_to: replyTo,
      correlation_id: `saipul-mod-${claimed.id}`,
      timestamp: Date.now(),
    })
    .select('id')
    .maybeSingle();

  if (insErr || !inserted?.id) {
    await releaseCase(attempts >= 3 ? 'failed' : 'pending');
    return json(500, { error: 'Gagal memposting penjelasan moderasi' });
  }

  await service
    .from('ai_moderation_cases')
    .update({
      status: 'explained',
      explanation: explanation.slice(0, 3000),
      explanation_message_id: inserted.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', caseId);

  return json(200, { ok: true, messageId: inserted.id });
});
