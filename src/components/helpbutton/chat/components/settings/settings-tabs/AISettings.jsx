import { useMemo } from "react";
import { MessageSquare, Sparkles, Brain, Calculator, BarChart3 } from "lucide-react";
import { ToggleSwitch } from "../components/ToggleSwitch";
import { AI_MODELS, TOKEN_OPTIONS } from "../settingsConfig";
import { storageService } from "../../logic/utils/storageService";

function AIQualityPanel() {
  const stats = useMemo(() => {
    try {
      const metrics = storageService.get('saipul_response_metrics', []);
      const list = Array.isArray(metrics) ? metrics : [];
      const withConf = list.filter(m => typeof m.confidence === 'number');
      const avgConf = withConf.length ? Math.round((withConf.reduce((a, m) => a + m.confidence, 0) / withConf.length) * 100) : null;
      const lowCount = list.filter(m => (typeof m.confidence === 'number' && m.confidence < 0.5) || String(m.source || '').includes('none')).length;
      const candidates = storageService.get('saipul_regression_candidates', []);
      return {
        total: list.length,
        avgConf,
        lowShare: list.length ? Math.round((lowCount / list.length) * 100) : 0,
        candidates: Array.isArray(candidates) ? candidates.length : 0
      };
    } catch {
      return { total: 0, avgConf: null, lowShare: 0, candidates: 0 };
    }
  }, []);

  return (
    <div className="p-3 bg-[var(--saipul-bg-input)] border border-[var(--saipul-border)] rounded-lg space-y-2">
      <h4 className="text-sm font-medium flex items-center gap-1.5" style={{ color: 'var(--saipul-text-primary)' }}>
        <BarChart3 size={15} style={{ color: 'var(--saipul-accent)' }} /> Kualitas Respons (perangkat ini)
      </h4>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2 rounded-lg" style={{ background: 'var(--saipul-bg-card)', border: '1px solid var(--saipul-border)' }}>
          <div className="text-base font-bold" style={{ color: 'var(--saipul-text-primary)' }}>{stats.total}</div>
          <div className="text-[10px]" style={{ color: 'var(--saipul-text-secondary)' }}>Respons tercatat</div>
        </div>
        <div className="p-2 rounded-lg" style={{ background: 'var(--saipul-bg-card)', border: '1px solid var(--saipul-border)' }}>
          <div className="text-base font-bold" style={{ color: 'var(--saipul-text-primary)' }}>{stats.avgConf !== null ? `${stats.avgConf}%` : '—'}</div>
          <div className="text-[10px]" style={{ color: 'var(--saipul-text-secondary)' }}>Rata-rata keyakinan</div>
        </div>
        <div className="p-2 rounded-lg" style={{ background: 'var(--saipul-bg-card)', border: '1px solid var(--saipul-border)' }}>
          <div className="text-base font-bold" style={{ color: 'var(--saipul-text-primary)' }}>{stats.lowShare}%</div>
          <div className="text-[10px]" style={{ color: 'var(--saipul-text-secondary)' }}>Keyakinan rendah</div>
        </div>
      </div>
      <p className="text-[11px]" style={{ color: 'var(--saipul-text-secondary)' }}>
        Kandidat regresi dari laporan pengguna: <strong>{stats.candidates}</strong> (tersimpan lokal; tidak dikirim ke mana pun).
      </p>
    </div>
  );
}

export function AISettings({ settings, handleSave }) {
  const RESPONSE_STYLES = [
    { value: '', label: 'Otomatis (Adaptif)' },
    { value: 'friendly', label: 'Santai & Ramah (Friendly)' },
    { value: 'formal', label: 'Resmi & Profesional (Formal)' },
    { value: 'concise', label: 'Ringkas & Padat (Concise)' },
    { value: 'technical', label: 'Teknis & Mendalam (Technical)' },
    { value: 'humorous', label: 'Humoris & Ceria (Humorous)' },
    { value: 'empathetic', label: 'Empatik & Solutif (Empathetic)' },
    { value: 'step-by-step', label: 'Langkah Demi Langkah (Step-by-Step)' }
  ];

  return (
    <div className="space-y-4">
      {/* Gaya Bahasa & Respon */}
      <div className="p-3 bg-[var(--saipul-bg-input)] border border-[var(--saipul-border)] rounded-lg space-y-3">
        <h4 className="text-sm font-medium text-[var(--saipul-text-primary)] flex items-center gap-1.5">
          <MessageSquare size={15} className="text-[var(--saipul-accent)]" /> Karakter & Gaya Bahasa
        </h4>
        
        <div>
          <label className="block text-xs text-[var(--saipul-text-secondary)] mb-1">Gaya Respons Bot</label>
          <select
            value={settings.responseStyle || ''}
            onChange={(e) => handleSave('responseStyle', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--saipul-accent)] outline-none"
            style={{ background: 'var(--saipul-surface)', color: 'var(--saipul-text)', borderColor: 'var(--saipul-border)' }}
          >
            {RESPONSE_STYLES.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          <p className="text-xs text-[var(--saipul-text-muted)] mt-1">
            Mengatur nada bicara dan panjang penjelasan SaipulAI saat berdialog.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div>
            <label className="block text-xs text-[var(--saipul-text-secondary)] mb-1">Kecepatan Respons</label>
            <select 
              value={settings.responseSpeed || 'balanced'}
              onChange={(e) => handleSave("responseSpeed", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--saipul-accent)] outline-none"
              style={{ background: 'var(--saipul-surface)', color: 'var(--saipul-text)', borderColor: 'var(--saipul-border)' }}
            >
              <option value="fast">Cepat (Respons Instan)</option>
              <option value="balanced">Seimbang (Rekomendasi)</option>
              <option value="thorough">Mendalam (Animasi Lengkap)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[var(--saipul-text-secondary)] mb-1 flex items-center gap-1">
              <Calculator size={12} className="text-[var(--saipul-accent)]" /> Presisi Matematika
            </label>
            <select 
              value={settings.calculationPrecision || 'high'}
              onChange={(e) => handleSave("calculationPrecision", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--saipul-accent)] outline-none"
              style={{ background: 'var(--saipul-surface)', color: 'var(--saipul-text)', borderColor: 'var(--saipul-border)' }}
            >
              <option value="low">Cepat (2 desimal)</option>
              <option value="medium">Standar (4 desimal)</option>
              <option value="high">Presisi Tinggi (6 desimal)</option>
              <option value="max">Maksimal (10 desimal)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-xs text-[var(--saipul-text-secondary)] mb-1">Tingkat Model AI</label>
            <select
              value={settings.aiModel || 'enhanced'}
              onChange={(e) => handleSave("aiModel", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--saipul-accent)] outline-none"
              style={{ background: 'var(--saipul-surface)', color: 'var(--saipul-text)', borderColor: 'var(--saipul-border)' }}
            >
              {AI_MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[var(--saipul-text-secondary)] mb-1">Batas Panjang Respons (Token)</label>
            <select
              value={settings.maxTokens || 1500}
              onChange={(e) => handleSave("maxTokens", Number(e.target.value))}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--saipul-accent)] outline-none"
              style={{ background: 'var(--saipul-surface)', color: 'var(--saipul-text)', borderColor: 'var(--saipul-border)' }}
            >
              {TOKEN_OPTIONS.map(t => <option key={t} value={t}>{t} token</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Interaktivitas Percakapan */}
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
          <div className="flex items-center gap-2">
            <Brain size={16} className="text-[var(--saipul-accent)]" />
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Ingat Konteks Obrolan</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Mengingat topik sebelumnya untuk pertanyaan lanjutan (follow-up)</p>
            </div>
          </div>
          <ToggleSwitch 
            checked={settings.memoryContext}
            onChange={(value) => handleSave("memoryContext", value)}
            id="memoryContext"
          />
        </div>

        <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[var(--saipul-accent)]" />
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Saran Pertanyaan Cepat</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Menampilkan tombol rekomendasi topik di bawah obrolan</p>
            </div>
          </div>
          <ToggleSwitch 
            checked={settings.autoSuggestions}
            onChange={(value) => handleSave("autoSuggestions", value)}
            id="autoSuggestions"
          />
        </div>

        <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[var(--saipul-accent)]" />
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Mode Kreatif</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Eksplorasi jawaban lebih luas dan variatif di luar templat baku</p>
            </div>
          </div>
          <ToggleSwitch
            checked={settings.creativeMode}
            onChange={(value) => handleSave("creativeMode", value)}
            id="creativeMode"
          />
        </div>

        <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
          <div className="flex items-center gap-2">
            <Brain size={16} className="text-[var(--saipul-accent)]" />
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Pelatihan Otomatis (Auto-Training)</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Belajar dari interaksi secara lokal sesuai pemicu & ambang keyakinan yang tersimpan</p>
            </div>
          </div>
          <ToggleSwitch
            checked={settings.autoTraining}
            onChange={(value) => handleSave("autoTraining", value)}
            id="autoTraining"
          />
        </div>
      </div>

      {/* Pengaturan SaipulLM Generatif */}
      <div className="p-3 bg-[var(--saipul-bg-input)] border border-[var(--saipul-border)] rounded-lg space-y-3">
        <h4 className="text-sm font-medium text-[var(--saipul-text-primary)] flex items-center gap-1.5">
          <Sparkles size={15} className="text-[var(--saipul-accent)]" /> SaipulLM Generatif (Lokal BPE)
        </h4>

        <div className="flex items-center justify-between p-2.5 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
          <div>
            <span className="text-xs font-medium text-[var(--saipul-text-primary)]">Auto-Fallback Generatif</span>
            <p className="text-[11px] text-[var(--saipul-text-secondary)]">Aktif otomatis saat template/KB langsung belum mencakup pertanyaan</p>
          </div>
          <ToggleSwitch
            checked={settings.generativeFallback !== false}
            onChange={(value) => handleSave("generativeFallback", value)}
            id="generativeFallback"
          />
        </div>

        <div className="flex items-center justify-between p-2.5 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
          <div>
            <span className="text-xs font-medium text-[var(--saipul-text-primary)]">Mode Generatif Penuh</span>
            <p className="text-[11px] text-[var(--saipul-text-secondary)]">Selalu coba jawab langsung token-demi-token dari referensi lokal</p>
          </div>
          <ToggleSwitch
            checked={Boolean(settings.generativeMode)}
            onChange={(value) => handleSave("generativeMode", value)}
            id="generativeMode"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-[var(--saipul-text-secondary)]" htmlFor="saipul-temperature">
                Temperature (Variasi)
              </label>
              <span className="text-xs font-mono" style={{ color: 'var(--saipul-accent)' }}>
                {Number(settings.temperature ?? 0.42).toFixed(2)}
              </span>
            </div>
            <input
              id="saipul-temperature"
              type="range"
              min="0.1"
              max="0.95"
              step="0.05"
              value={settings.temperature ?? 0.42}
              onChange={(e) => handleSave("temperature", Number(e.target.value))}
              className="w-full accent-[var(--saipul-accent)]"
            />
          </div>

          <div>
            <label className="block text-xs text-[var(--saipul-text-secondary)] mb-1" htmlFor="saipul-max-new-tokens">
              Maks. Token Generasi
            </label>
            <select
              id="saipul-max-new-tokens"
              value={settings.maxNewTokens ?? 68}
              onChange={(e) => handleSave("maxNewTokens", Number(e.target.value))}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[var(--saipul-accent)] outline-none"
              style={{ background: 'var(--saipul-surface)', color: 'var(--saipul-text)', borderColor: 'var(--saipul-border)' }}
            >
              <option value={40}>Ringkas (40 token)</option>
              <option value={68}>Standar (68 token)</option>
              <option value={110}>Panjang (110 token)</option>
              <option value={160}>Mendalam (160 token)</option>
            </select>
          </div>
        </div>
      </div>

      <AIQualityPanel />
    </div>
  );
}
