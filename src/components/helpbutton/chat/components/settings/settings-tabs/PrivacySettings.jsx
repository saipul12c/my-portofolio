import { useRef } from "react";
import { Shield, Trash2, Download, HardDrive, UploadCloud } from "lucide-react";
import { ToggleSwitch } from "../components/ToggleSwitch";
import { storageService } from "../../logic/utils/storageService";
import { clearSessionMemory } from "../../../../../../utils/ai/sessionMemory";

export function PrivacySettings({ 
  settings, 
  handleSave, 
  clearUploadedData, 
  handleFileUpload,
  deleteSingleFile,
  uploadedFiles = [],
  uploadProgress = 0,
  isUploading = false,
  fileStats = {}, 
  formatFileSize = (bytes) => `${bytes} B`, 
  getFileIcon = () => '📁',
  exportKnowledgeBase,
  exportChat,
  onExportChat,
  onImportChat
}) {
  const fileInputRef = useRef(null);
  const importInputRef = useRef(null);

  const handleExportChat = () => {
    try {
      const fn = typeof onExportChat === 'function' ? onExportChat : (typeof exportChat === 'function' ? exportChat : null);
      if (fn) { fn(); return; }
      const all = storageService.exportAll() || {};
      const saipulData = Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('saipul')));
      const history = storageService.get('saipul_chat_history', []);
      const payload = {
        exportDate: new Date().toISOString(),
        version: 1,
        messages: Array.isArray(history) ? history : [],
        storage: saipulData
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `saipulai-chat-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Error exporting chat:", e);
      alert("Gagal mengekspor chat.");
    }
  };

  const handleImportChatFile = async (e) => {
    const file = e?.target?.files?.[0];
    try { if (e?.target) e.target.value = ''; } catch { /* ignore */ }
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (typeof onImportChat === 'function') {
        const count = onImportChat(data);
        if (!count && count !== 0) { /* fall through to storage write below */ }
        else { alert(`Impor chat berhasil (${count || 0} pesan).`); return; }
      }
      const saipulKeys = (data && typeof data === 'object' && !Array.isArray(data))
        ? Object.keys(data).filter(k => k.startsWith('saipul'))
        : [];
      let count = 0;
      if (saipulKeys.length > 0 && !Array.isArray(data.messages)) {
        storageService.importData(Object.fromEntries(saipulKeys.map(k => [k, data[k]])), true);
        const saved = storageService.get('saipul_chat_history', []);
        count = Array.isArray(saved) ? saved.length : 0;
      } else if (data && typeof data === 'object' && data.storage && typeof data.storage === 'object') {
        const storageKeys = Object.keys(data.storage);
        if (storageKeys.length) storageService.importData(data.storage, true);
        const msgs = Array.isArray(data.messages) ? data.messages : [];
        if (msgs.length) { storageService.set('saipul_chat_history', msgs); count = msgs.length; }
      } else {
        const msgs = Array.isArray(data) ? data : (Array.isArray(data?.messages) ? data.messages : []);
        if (!msgs.length) throw new Error('Format file tidak dikenali');
        storageService.set('saipul_chat_history', msgs);
        storageService.set('saipul_chat_version', '8.0.0');
        count = msgs.length;
      }
      window.dispatchEvent(new CustomEvent('saipul_chat_imported', { detail: { count } }));
      alert(`Impor chat berhasil (${count} pesan).`);
    } catch (err) {
      console.error("Error importing chat:", err);
      alert("Gagal mengimpor chat. Pastikan file JSON ekspor yang valid.");
    }
  };

  const handleClearChatHistory = () => {
    if (typeof window !== "undefined" && window.confirm("Hapus SEMUA data AI lokal (riwayat chat, profil yang diingat AI, telemetri analitik, contoh pelatihan, laporan, dan memori sesi)? Dokumen unggahan tidak ikut terhapus (ada tombol tersendiri). Tindakan ini tidak dapat dibatalkan.")) {
      try {
        const knownKeys = [
          "saipul_settings", "saipul_chat_history", "saipul_chat_version", "saipul_chat_sessions",
          "saipul_chat_backup", "saipul_chat_archive", "saipul_profile", "saipul_feedback_store",
          "saipul_question_stats", "saipul_question_counter", "saipul_chat_anomalies", "saipul_chat_reports",
          "saipul_response_evaluations", "saipul_response_metrics", "saipul_analytics_events",
          "saipul_moderation_flags", "saipul_rate", "saipul_uploaded_data", "saipul_file_metadata",
          "saipul_input_training_v1", "saipul_benchmark_insights_v1", "saipul_benchmark_last_run",
          "saipul_regression_candidates", "saipul_last_report", "ai_search_history", "aiQueries"
        ];
        knownKeys.forEach(key => { try { storageService.remove(key); } catch { /* ignore */ } });
        // Prefix scan in both storages (covers keys not in the known list)
        [typeof localStorage !== 'undefined' ? localStorage : null, typeof sessionStorage !== 'undefined' ? sessionStorage : null]
          .filter(Boolean)
          .forEach(store => {
            try {
              Object.keys(store)
                .filter(key => key.startsWith('saipul') || knownKeys.includes(key))
                .forEach(key => store.removeItem(key));
            } catch { /* ignore */ }
          });
        try { clearSessionMemory(); } catch { /* session storage opsional */ }
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new CustomEvent("saipul_chat_cleared"));
        alert("Semua data AI lokal berhasil dibersihkan!");
      } catch (e) {
        console.error("Error clearing chat history:", e);
        alert("Gagal menghapus data AI lokal.");
      }
    }
  };

  const totalUploadedFiles = fileStats?.totalFiles || uploadedFiles.length || 0;
  const maxMb = settings?.maxFileSize || 10;
  const allowedList = Array.isArray(settings?.allowedFileTypes) && settings.allowedFileTypes.length > 0
    ? settings.allowedFileTypes
    : ['txt', 'md', 'csv', 'json', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png'];
  const allowedExtensions = allowedList.join(', .');
  const acceptAttr = allowedList.map(ext => `.${String(ext).replace(/^\./, '')}`).join(',');

  return (
    <div className="space-y-4">
      {/* 1. Bagian Unggah Dokumen & Manajemen Knowledge Base */}
      <div className="p-3 bg-[var(--saipul-bg-input)] border border-[var(--saipul-border)] rounded-lg space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-medium text-[var(--saipul-text-primary)] flex items-center gap-1.5">
            <UploadCloud size={16} className="text-[var(--saipul-accent)]" /> Unggah Dokumen ke Memori SaipulAI
          </h4>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--saipul-accent)]/10 text-[var(--saipul-accent)] font-medium">
            {totalUploadedFiles} berkas • Maks {maxMb}MB
          </span>
        </div>

        <p className="text-xs text-[var(--saipul-text-muted)]">
          Unggah dokumen (`.txt`, `.md`, `.csv`, `.json`, `.pdf`, `.docx`, `.xlsx`) untuk dibaca & diindeks isinya. Gambar hanya dicatat metadata (isi piksel belum dianalisis).
        </p>

        {/* Input File Tersembunyi */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          multiple
          accept={acceptAttr}
          className="hidden"
        />

        {/* Area Drag & Drop / Tombol Pemilih Berkas */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer?.files?.length && typeof handleFileUpload === 'function') {
              handleFileUpload({ target: { files: e.dataTransfer.files } });
            }
          }}
          className="border-2 border-dashed border-[var(--saipul-border)] hover:border-[var(--saipul-accent)] bg-[var(--saipul-bg-card)] rounded-xl p-4 text-center cursor-pointer transition-all hover:bg-[var(--saipul-accent)]/5 group"
        >
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-10 h-10 rounded-full bg-[var(--saipul-accent)]/10 text-[var(--saipul-accent)] flex items-center justify-center group-hover:scale-110 transition-transform">
              <UploadCloud size={20} />
            </div>
            <span className="text-xs font-medium text-[var(--saipul-text-primary)]">
              {isUploading ? "Sedang memproses dokumen..." : "Klik untuk memilih berkas atau seret dokumen ke sini"}
            </span>
            <span className="text-[10px] text-[var(--saipul-text-secondary)]">
              Mendukung format: .{allowedExtensions}
            </span>
          </div>
        </div>

        {/* Indikator Progress Upload */}
        {(uploadProgress > 0 || isUploading) && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[var(--saipul-text-secondary)]">
              <span>Memproses berkas...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full bg-[var(--saipul-border)] h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-[var(--saipul-accent)] h-full transition-all duration-300 rounded-full"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Daftar Dokumen yang Tersimpan */}
        {uploadedFiles.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[var(--saipul-border)]">
            <div className="flex items-center justify-between text-xs text-[var(--saipul-text-secondary)]">
              <span className="font-medium">Dokumen Terindeks ({uploadedFiles.length})</span>
              <span>Total: {formatFileSize(fileStats?.totalSize || 0)}</span>
            </div>

            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {uploadedFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between p-2 rounded-lg bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] text-xs"
                >
                  <div className="flex items-center gap-2 overflow-hidden pr-2">
                    <span className="text-sm">{getFileIcon(file.extension)}</span>
                    <div className="truncate">
                      <p className="font-medium text-[var(--saipul-text-primary)] truncate">{file.name}</p>
                      <p className="text-[10px] text-[var(--saipul-text-muted)]">
                        {formatFileSize(file.size)} • {file.sentences || 0} kalimat terindeks
                      </p>
                    </div>
                  </div>

                  {typeof deleteSingleFile === 'function' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSingleFile(file.name);
                      }}
                      title="Hapus berkas ini"
                      className="p-1 rounded text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {typeof clearUploadedData === 'function' && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={clearUploadedData}
                  className="text-xs text-red-400 hover:text-red-300 hover:underline flex items-center gap-1 font-medium transition-colors"
                >
                  <Trash2 size={12} /> Bersihkan Semua Dokumen
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Pengaturan Privasi & Keamanan Lokal */}
      <div className="p-3 bg-[var(--saipul-bg-input)] border border-[var(--saipul-border)] rounded-lg space-y-3">
        <h4 className="text-sm font-medium text-[var(--saipul-text-primary)] flex items-center gap-1.5">
          <Shield size={15} className="text-[var(--saipul-accent)]" /> Keamanan & Penyimpanan Lokal
        </h4>

        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Mode Privasi (Incognito)</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Jangan simpan riwayat percakapan apa pun ke browser</p>
            </div>
            <ToggleSwitch 
              checked={settings?.privacyMode}
              onChange={(value) => handleSave("privacyMode", value)}
              id="privacyMode"
            />
          </div>

          <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Simpan Otomatis (Auto-Save)</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Simpan pesan secara otomatis agar tidak hilang saat reload</p>
            </div>
            <ToggleSwitch
              checked={settings?.autoSave}
              onChange={(value) => handleSave("autoSave", value)}
              id="autoSave"
            />
          </div>

          <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Simpan Semua Percakapan</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Arsipkan setiap snapshot percakapan (nonaktif bila Mode Privasi aktif)</p>
            </div>
            <ToggleSwitch
              checked={settings?.storeAllConversations}
              onChange={(value) => handleSave("storeAllConversations", value)}
              id="storeAllConversations"
            />
          </div>

          <div className="flex items-center justify-between p-3 bg-[var(--saipul-bg-card)] border border-[var(--saipul-border)] rounded-lg">
            <div>
              <span className="text-sm font-medium text-[var(--saipul-text-primary)]">Telemetri & Analitik Lokal</span>
              <p className="text-xs text-[var(--saipul-text-secondary)]">Catat metrik respons secara anonim di perangkat lokal untuk optimasi akurasi</p>
            </div>
            <ToggleSwitch 
              checked={settings?.enableAnalytics}
              onChange={(value) => handleSave("enableAnalytics", value)}
              id="enableAnalytics"
            />
          </div>
        </div>
      </div>

      {/* 3. Manajemen Ekspor & Pembersihan Riwayat */}
      <div className="p-3 bg-[var(--saipul-bg-input)] border border-[var(--saipul-border)] rounded-lg space-y-3">
        <h4 className="text-sm font-medium text-[var(--saipul-text-primary)] flex items-center gap-1.5">
          <HardDrive size={15} className="text-[var(--saipul-accent)]" /> Ekspor & Pembersihan Riwayat
        </h4>
        
        <p className="text-xs text-[var(--saipul-text-muted)]">
          Seluruh data percakapan dan dokumen disimpan secara aman di perangkat lokal Anda.
        </p>

        <input
          type="file"
          ref={importInputRef}
          accept=".json,application/json"
          onChange={handleImportChatFile}
          className="hidden"
          aria-label="Impor chat (.json)"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleExportChat}
            className="px-3 py-2.5 rounded-lg border flex items-center justify-center gap-2 text-xs font-medium transition-all hover:brightness-110 active:scale-95"
            style={{ borderColor: 'var(--saipul-border)', background: 'var(--saipul-bg-card)', color: 'var(--saipul-accent)' }}
          >
            <Download size={14} />
            Ekspor Chat (.json)
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="px-3 py-2.5 rounded-lg border flex items-center justify-center gap-2 text-xs font-medium transition-all hover:brightness-110 active:scale-95"
            style={{ borderColor: 'var(--saipul-border)', background: 'var(--saipul-bg-card)', color: 'var(--saipul-accent)' }}
          >
            <UploadCloud size={14} />
            Impor Chat (.json)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {typeof exportKnowledgeBase === 'function' && (
            <button
              type="button"
              onClick={exportKnowledgeBase}
              className="px-3 py-2.5 rounded-lg border flex items-center justify-center gap-2 text-xs font-medium transition-all hover:brightness-110 active:scale-95"
              style={{ borderColor: 'var(--saipul-border)', background: 'var(--saipul-bg-card)', color: 'var(--saipul-accent)' }}
            >
              <Download size={14} />
              Ekspor Data Chat (.json)
            </button>
          )}

          <button
            type="button"
            onClick={handleClearChatHistory}
            className="px-3 py-2.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center gap-2 text-xs font-medium transition-all active:scale-95"
          >
            <Trash2 size={14} />
            Hapus Semua Data AI Lokal
          </button>
        </div>
      </div>
    </div>
  );
}
