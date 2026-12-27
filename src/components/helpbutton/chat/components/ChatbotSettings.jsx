import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useCallback } from "react";
import { DEFAULT_ALLOWED_TYPES } from './logic/utils/fileProcessor';
import { SettingsSidebar } from "./settings/bar/SettingsSidebar";
import { SettingsContent } from "./settings/conten/SettingsContent";
import { useSettings } from "./settings/hooks/useSettings";
import { useFileManagement } from "./settings/hooks/useFileManagement";

const TAB_ALIAS_MAP = {
  general: 'umum',
  appearance: 'umum',
  performance: 'umum',
  perform: 'umum',
  umum: 'umum',
  ai: 'ai',
  data: 'ai',
  behavior: 'ai',
  privacy: 'privacy',
  storage: 'privacy',
  file: 'privacy',
  files: 'privacy',
  shortcuts: 'shortcuts',
  advanced: 'shortcuts'
};

// Enhanced settings validation dari file kedua
const validateSettings = (settings) => {
  if (settings.maxFileSize <= 0) {
    console.warn("Invalid maxFileSize, resetting to default (10MB)");
    settings.maxFileSize = 10;
  }

  if (!Array.isArray(settings.allowedFileTypes) || settings.allowedFileTypes.length === 0) {
    console.warn("Invalid allowedFileTypes, resetting to default");
    settings.allowedFileTypes = DEFAULT_ALLOWED_TYPES;
  }

  return settings;
};

export function ChatbotSettings({
  onClose,
  knowledgeBase = {},
  updateKnowledgeBase,
  knowledgeStats = {},
  initialTab = null
}) {
  const {
    settings,
    handleSave,
    handleReset,
    safeKnowledgeBase,
    totalKBCategories
  } = useSettings(knowledgeBase, initialTab);

  const {
    uploadedFiles,
    fileStats,
    uploadProgress,
    isUploading,
    loadFileStatistics,
    handleFileUpload,
    deleteSingleFile,
    clearUploadedData,
    exportKnowledgeBase: baseExportKB,
    getFileIcon,
    formatFileSize
  } = useFileManagement(settings, updateKnowledgeBase, safeKnowledgeBase, knowledgeStats);

  // Debounce timer ref untuk prevent rapid settings saves
  const saveDebounceRef = useRef(null);



  useEffect(() => {
    // Refresh file stats once on mount or when KB data structure is updated
    loadFileStatistics();
  }, [loadFileStatistics]);

  useEffect(() => {
    // Validate settings saat komponen dimuat — only save if different

    const validatedSettings = validateSettings({ ...settings });

    if (saveDebounceRef.current) {
      clearTimeout(saveDebounceRef.current);
    }

    saveDebounceRef.current = setTimeout(() => {
      try {
        // Hanya simpan bila validasi benar-benar mengubah nilai. Membandingkan
        // dengan settings aktif (bukan ref yang mulai kosong) mencegah siklus
        // simpan ganda — dan penulisan ulang — setiap kali panel dibuka.
        if (JSON.stringify(validatedSettings || {}) !== JSON.stringify(settings || {})) {
          handleSave(validatedSettings);
        }
      } catch (err) {
        console.warn("Error comparing settings:", err);
      }
      saveDebounceRef.current = null;
    }, 500);


    return () => {
      if (saveDebounceRef.current) {
        clearTimeout(saveDebounceRef.current);
      }
    };
  }, [settings, handleSave]); // Removed safeKnowledgeBase and loadFileStatistics to avoid loops



  // Listen for external requests to open a specific settings tab
  const handler = useCallback((e) => {
    try {
      const tab = e?.detail?.tab;
      const context = e?.detail?.context;
      if (tab) {
        const canonicalTab = TAB_ALIAS_MAP[String(tab).toLowerCase()] || tab;
        handleSave("activeTab", canonicalTab);
      }
      if (context) {
        // store context in settings so child components can react
        try {
          handleSave('settingsContext', context);
        } catch (_e) { void _e; }
      }
    } catch (err) { void err; }
  }, [handleSave]);

  useEffect(() => {
    window.addEventListener('saipul_open_settings_tab', handler);
    return () => window.removeEventListener('saipul_open_settings_tab', handler);
  }, [handler]);

  // Enhanced reset function
  const enhancedHandleReset = () => {
    handleReset();
  };

  // Enhanced close handler dengan validation
  const handleClose = useCallback(() => {
    const validatedSettings = validateSettings({ ...settings });
    handleSave(validatedSettings);
    onClose();
  }, [settings, handleSave, onClose]);

  useEffect(() => {
    const closeHandler = () => handleClose();
    window.addEventListener('saipul_close_settings', closeHandler);
    return () => window.removeEventListener('saipul_close_settings', closeHandler);
  }, [handleClose]);

  // Determine theme style category for CSS targeting
  const theme = settings?.theme || 'dark';
  const isLightLike = ['light', 'sepia', 'solar', 'soft'].includes(theme) || (theme === 'system' && typeof window !== 'undefined' && !window.matchMedia('(prefers-color-scheme: dark)').matches);
  const themeStyleAttribute = isLightLike ? 'light' : 'dark';

  const modalRef = useRef(null);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ duration: 0.3, type: "spring", stiffness: 300, damping: 30 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-[10000] p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan SaipulAI"
      >
        <div ref={modalRef} data-theme-style={themeStyleAttribute} className="saipul-settings-root bg-gray-900 text-gray-200 w-full max-w-[700px] max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden border border-gray-700" style={{ background: 'var(--saipul-modal-bg)' }}>

          <div className="flex flex-row h-[550px]">
            <SettingsSidebar
              activeTab={TAB_ALIAS_MAP[settings.activeTab] || settings.activeTab}
              setActiveTab={(tab) => handleSave("activeTab", TAB_ALIAS_MAP[tab] || tab)}
            />

            <SettingsContent
              activeTab={TAB_ALIAS_MAP[settings.activeTab] || settings.activeTab}
              settings={settings}
              handleSave={handleSave}
              handleReset={enhancedHandleReset}
              onClose={handleClose}
              uploadedFiles={uploadedFiles}
              fileStats={fileStats}
              handleFileUpload={handleFileUpload}
              deleteSingleFile={deleteSingleFile}
              clearUploadedData={clearUploadedData}
              exportKnowledgeBase={baseExportKB}
              getFileIcon={getFileIcon}
              formatFileSize={formatFileSize}
              uploadProgress={uploadProgress}
              isUploading={isUploading}
              totalKBCategories={totalKBCategories}
              knowledgeStats={knowledgeStats}
              safeKnowledgeBase={safeKnowledgeBase}
            />
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}