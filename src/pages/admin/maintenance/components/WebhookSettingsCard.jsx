import React, { useEffect, useState } from 'react';
import { BellRing, Save, Send, ShieldCheck, AlertTriangle } from 'lucide-react';
import { normalizeWebhookConfig } from '../../../../services/maintenanceService';

export default function WebhookSettingsCard({
  webhookConfig,
  webhookSource,
  webhookTableMissing,
  saving,
  onSaveWebhook,
  onTestWebhook,
}) {
  const [form, setForm] = useState(() => normalizeWebhookConfig(webhookConfig));
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setForm(normalizeWebhookConfig(webhookConfig));
  }, [webhookConfig]);

  const handleSave = async (e) => {
    e.preventDefault();
    await onSaveWebhook?.(form);
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      await onTestWebhook?.(form);
    } finally {
      setTesting(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-slate-900/80 border border-white/10 rounded-3xl p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-300">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Webhook Alert Otomatis (Discord / Custom JSON)
            </h3>
            <p className="text-xs text-gray-400">
              Kirim notifikasi otomatis saat Maintenance Global, Panic Lockdown, atau Pemulihan terjadi. URL disimpan terpisah dari konfigurasi publik.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            webhookTableMissing
              ? 'bg-amber-500/15 text-amber-200 border-amber-400/30'
              : 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
          }`}
        >
          {webhookTableMissing ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Tersimpan Lokal ({webhookSource})</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Terenkripsi RLS Privat ({webhookSource})</span>
            </>
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-950/70 border border-white/10 cursor-pointer">
          <div>
            <p className="text-xs font-bold text-white">Aktifkan Webhook Alert</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Kirim POST webhook secara otomatis.</p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(form.enabled)}
            onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
            className="w-4 h-4 accent-teal-400"
          />
        </label>

        <div>
          <label className="block text-xs text-gray-300 mb-1">Format Payload</label>
          <select
            value={form.provider}
            onChange={(e) => setForm((p) => ({ ...p, provider: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          >
            <option value="discord">Discord Webhook (Embed)</option>
            <option value="telegram">Telegram Bot API (Native)</option>
            <option value="email">Email Alert (Resend / Custom API)</option>
            <option value="custom">Custom JSON Endpoint (n8n / Slack)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-gray-300 mb-1">Mention / Prefix (Opsional)</label>
          <input
            type="text"
            value={form.mentionText}
            onChange={(e) => setForm((p) => ({ ...p, mentionText: e.target.value }))}
            placeholder="Contoh: @here atau [PROD]"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
          />
        </div>
      </div>

      {form.provider === 'telegram' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-300 mb-1">Telegram Bot Token</label>
            <input
              type="password"
              value={form.telegramBotToken || ''}
              onChange={(e) => setForm((p) => ({ ...p, telegramBotToken: e.target.value }))}
              placeholder="123456:ABC-DEF..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-300 mb-1">Telegram Chat ID</label>
            <input
              type="text"
              value={form.telegramChatId || ''}
              onChange={(e) => setForm((p) => ({ ...p, telegramChatId: e.target.value }))}
              placeholder="-1001234567890"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
            />
          </div>
        </div>
      )}

      {form.provider === 'email' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-gray-300 mb-1">Email API Endpoint</label>
            <input
              type="url"
              value={form.emailApiUrl || ''}
              onChange={(e) => setForm((p) => ({ ...p, emailApiUrl: e.target.value }))}
              placeholder="https://api.resend.com/emails"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-300 mb-1">Email Tujuan</label>
            <input
              type="email"
              value={form.emailTo || ''}
              onChange={(e) => setForm((p) => ({ ...p, emailTo: e.target.value }))}
              placeholder="admin@domain.com"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-300 mb-1">API Key (Opsional)</label>
            <input
              type="password"
              value={form.emailApiKey || ''}
              onChange={(e) => setForm((p) => ({ ...p, emailApiKey: e.target.value }))}
              placeholder="re_..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
            />
          </div>
        </div>
      )}

      {(form.provider === 'discord' || form.provider === 'custom') && (
        <div>
          <label className="block text-xs text-gray-300 mb-1">Webhook URL</label>
          <input
            type="url"
            value={form.url}
            onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
            placeholder="https://discord.com/api/webhooks/..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white placeholder-gray-500"
          />
        </div>
      )}

      {form.provider === 'custom' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-300 mb-1">
              Secret Token (<code className="text-teal-300">X-Webhook-Secret</code>)
            </label>
            <input
              type="password"
              value={form.secretToken || ''}
              onChange={(e) => setForm((p) => ({ ...p, secretToken: e.target.value }))}
              placeholder="Opsional: token otorisasi endpoint custom..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-300 mb-1">
              Custom Headers JSON (Opsional)
            </label>
            <input
              type="text"
              value={form.customHeaders || ''}
              onChange={(e) => setForm((p) => ({ ...p, customHeaders: e.target.value }))}
              placeholder='{"Authorization": "Bearer ..."}'
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs font-mono text-white"
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          { key: 'notifyOnGlobal', label: 'Toggle Maintenance Global' },
          { key: 'notifyOnPanic', label: 'Panic Lockdown Darurat' },
          { key: 'notifyOnRecovery', label: 'Pemulihan Online' },
          { key: 'notifyOnSchedule', label: 'Perubahan Jadwal/Playbook' },
        ].map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/70 border border-white/10 cursor-pointer text-xs text-gray-200"
          >
            <span>{item.label}</span>
            <input
              type="checkbox"
              checked={form[item.key] !== false}
              onChange={(e) => setForm((p) => ({ ...p, [item.key]: e.target.checked }))}
              className="w-4 h-4 accent-teal-400"
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
        <div className="text-[11px] text-gray-400">
          {form.lastSentAt
            ? `Pengiriman terakhir: ${new Date(form.lastSentAt).toLocaleString('id-ID')} (${form.lastStatus || 'OK'})`
            : 'Belum ada riwayat pengiriman webhook.'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={
              testing ||
              saving ||
              (form.provider === 'telegram'
                ? !form.telegramBotToken?.trim() || !form.telegramChatId?.trim()
                : form.provider === 'email'
                  ? !form.emailApiUrl?.trim() || !form.emailTo?.trim()
                  : !form.url.trim())
            }
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-cyan-200 font-semibold cursor-pointer disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'Mengirim Tes...' : 'Kirim Tes Webhook'}</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Webhook Privat</span>
          </button>
        </div>
      </div>

      {Array.isArray(form.deliveryHistory) && form.deliveryHistory.length > 0 && (
        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-gray-400">
              Riwayat Pengiriman Webhook ({form.deliveryHistory.length})
            </p>
            <button
              type="button"
              onClick={() => {
                const cleared = { ...form, deliveryHistory: [] };
                setForm(cleared);
                onSaveWebhook?.(cleared);
              }}
              className="text-[11px] text-rose-300 hover:underline cursor-pointer"
            >
              Bersihkan Riwayat
            </button>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
            {form.deliveryHistory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950/70 border border-white/5 text-[11px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                      item.ok
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {item.ok ? 'OK' : 'FAIL'}
                  </span>
                  <span className="font-mono text-gray-200 truncate">{item.action}</span>
                  <span className="text-gray-400 truncate">{item.status}</span>
                </div>
                <span className="text-[10px] font-mono text-gray-500 shrink-0">
                  {new Date(item.sentAt).toLocaleString('id-ID')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
