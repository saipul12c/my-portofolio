// Supabase Edge Function: maintenance-cron
// Evaluasi jadwal maintenance windows di server dan kirim webhook otomatis
// (Discord / Custom JSON / Telegram Bot API / Email Resend) tanpa bergantung pada browser admin.
//
// Deployment:
//   supabase functions deploy maintenance-cron
//   supabase secrets set SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... CRON_SECRET=...
//
// Penjadwalan (pg_cron atau external cron tiap 1-5 menit):
//   POST https://<project>.supabase.co/functions/v1/maintenance-cron
//   Header: Authorization: Bearer <CRON_SECRET>

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface ScheduledWindow {
  id: string;
  title: string;
  scope: 'global' | 'pages';
  pageKeys?: string[];
  startAt: string;
  endAt: string;
  status?: string;
}

interface WebhookConfig {
  enabled?: boolean;
  provider?: 'discord' | 'telegram' | 'email' | 'custom';
  url?: string;
  mentionText?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  emailApiUrl?: string;
  emailTo?: string;
  emailApiKey?: string;
  notifyOnSchedule?: boolean;
}

async function dispatchWebhook(wh: WebhookConfig, title: string, description: string) {
  if (!wh?.enabled || wh.notifyOnSchedule === false) return { skipped: true };

  if (wh.provider === 'telegram' && wh.telegramBotToken && wh.telegramChatId) {
    const resp = await fetch(
      `https://api.telegram.org/bot${wh.telegramBotToken}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: wh.telegramChatId,
          text: `*${title}*\n${description}`,
          parse_mode: 'Markdown',
        }),
      }
    );
    return { sent: resp.ok, status: resp.status };
  }

  if (wh.provider === 'email' && wh.emailApiUrl && wh.emailTo) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (wh.emailApiKey) headers['Authorization'] = `Bearer ${wh.emailApiKey}`;
    const resp = await fetch(wh.emailApiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        to: wh.emailTo,
        subject: title,
        text: description,
      }),
    });
    return { sent: resp.ok, status: resp.status };
  }

  if (!wh.url) return { skipped: true };

  const body =
    wh.provider === 'discord'
      ? {
          content: wh.mentionText || undefined,
          embeds: [{ title, description, timestamp: new Date().toISOString(), color: 0x14b8a6 }],
        }
      : { title, description, source: 'maintenance-cron', timestamp: new Date().toISOString() };

  const resp = await fetch(wh.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { sent: resp.ok, status: resp.status };
}

Deno.serve(async (req) => {
  const cronSecret = Deno.env.get('CRON_SECRET');
  // Fail-closed: tanpa CRON_SECRET fungsi tidak boleh dieksekusi siapa pun,
  // karena fungsi ini menulis config dengan service role dan menembak webhook.
  if (!cronSecret) {
    return new Response(JSON.stringify({ error: 'CRON_SECRET is not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const auth = req.headers.get('Authorization') || '';
  if (auth !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase env vars' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const nowMs = Date.now();

  const { data: cfgRow, error: cfgErr } = await supabase
    .from('system_config')
    .select('value, updated_at')
    .eq('key', 'site_maintenance')
    .single();

  if (cfgErr || !cfgRow?.value) {
    return new Response(JSON.stringify({ error: cfgErr?.message || 'Config not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { data: whRow } = await supabase
    .from('maintenance_private_config')
    .select('value')
    .eq('key', 'webhook_config')
    .maybeSingle();

  const wh: WebhookConfig = whRow?.value || {};
  const config = cfgRow.value;
  const windows: ScheduledWindow[] = Array.isArray(config.scheduledWindows)
    ? config.scheduledWindows
    : [];

  let changed = false;
  const events: string[] = [];
  const webhookJobs: Array<{ title: string; description: string }> = [];

  for (const win of windows) {
    if (win.status === 'cancelled' || win.status === 'completed') continue;
    const startMs = Date.parse(win.startAt || '');
    const endMs = Date.parse(win.endAt || '');
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;

    if (nowMs >= startMs && nowMs < endMs && win.status !== 'active') {
      win.status = 'active';
      changed = true;
      events.push(`activated:${win.id}`);
      webhookJobs.push({
        title: `Maintenance Dimulai: ${win.title}`,
        description: `Scope: ${win.scope}${win.pageKeys?.length ? ` (${win.pageKeys.join(', ')})` : ''}`,
      });
    } else if (nowMs >= endMs && win.status === 'active') {
      win.status = 'completed';
      changed = true;
      events.push(`completed:${win.id}`);
      webhookJobs.push({
        title: `Maintenance Selesai: ${win.title}`,
        description: `Layanan pada scope ${win.scope} telah kembali beroperasi normal.`,
      });
    } else if (nowMs >= endMs) {
      // Window terlewat seluruhnya saat cron tidak berjalan: tandai selesai
      // agar tidak menggantung berstatus pending selamanya (tanpa webhook).
      win.status = 'completed';
      changed = true;
      events.push(`expired:${win.id}`);
    }
  }

  if (changed) {
    // Persist SEBELUM dispatch: bila instance mati setelah webhook, run
    // berikutnya tidak mengirim notifikasi yang sama dua kali. Optimistic
    // lock pada updated_at mencegah cron menimpa edit admin yang terjadi
    // di antara read dan write.
    const { data: updatedRows, error: updateErr } = await supabase
      .from('system_config')
      .update({
        value: {
          ...config,
          scheduledWindows: windows,
          updatedAt: new Date().toISOString(),
          updatedBy: 'maintenance-cron',
        },
        updated_at: new Date().toISOString(),
      })
      .eq('key', 'site_maintenance')
      .eq('updated_at', cfgRow.updated_at)
      .select('key');

    if (updateErr) {
      return new Response(JSON.stringify({ error: updateErr.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (!updatedRows || updatedRows.length === 0) {
      return new Response(JSON.stringify({ ok: false, conflict: true, events }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    for (const job of webhookJobs) {
      await dispatchWebhook(wh, job.title, job.description).catch(() => {});
    }

    const { error: logErr } = await supabase.from('maintenance_logs').insert({
      admin_name: 'maintenance-cron',
      action: 'CRON_WINDOW_SYNC',
      scope: 'schedule',
      details: { events },
    });
    if (logErr) console.error('maintenance-cron: gagal menulis log', logErr.message);
  }

  return new Response(
    JSON.stringify({ ok: true, checkedAt: new Date().toISOString(), events }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
