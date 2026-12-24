import { useMaintenance } from '../context/useMaintenance';

/**
 * Membaca satu flag read-only interaksi dari konfigurasi Maintenance.
 * Dipakai halaman publik agar toggle di Dashboard Maintenance benar-benar
 * mengunci aksi (bukan hanya tersimpan di database).
 *
 * Contoh: const isFormDisabled = useReadOnlyControl('contactFormDisabled');
 */
export function useReadOnlyControl(key) {
  const { config } = useMaintenance();
  return Boolean(config?.readOnlyControls?.[key]);
}

export default useReadOnlyControl;
