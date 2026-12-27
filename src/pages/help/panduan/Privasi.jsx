import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
	ShieldCheck,
	Database,
	EyeOff,
	FileText,
	UserCheck,
	MessageCircle,
	ChevronRight,
	Zap,
	Fingerprint,
	KeyRound,
	Mail,
	Sparkles,
	CheckCircle2,
	Globe,
	Lock,
	Cpu,
	Trash2,
	RefreshCw,
	ArrowRight,
	FileLock2,
	BookOpen,
	Settings,
	AlertTriangle,
	Layers
} from 'lucide-react';
import { useAuth } from '../../../context/useAuth';
import { DEFAULT_SETTINGS } from '../../../components/helpbutton/chat/config';
import { SETTINGS_KEY } from '../../../components/helpbutton/chat/components/logic/utils/fileProcessor';
import SEO from '../../../components/SEO';
import { useLiveCsContent } from '../../../hooks/useLiveCsContent';
import { fetchLiveCsMaintenancePayload, LIVE_CS_MAINTENANCE_ENC_KEY, LIVE_CS_BLOG_ADMIN_ENC_KEY } from '../../../services/liveCsContentService';
import { DEFAULT_PRIVACY_TEXTS } from '../../../data/liveCsContentDefaults';
import { getLiveCsContext, getLiveCsContextBackPath, hasLiveCsContextAccess, isGatedLiveCsContext, decryptLiveCsPayload, LIVE_CS_MAINTENANCE_PAYLOAD, LIVE_CS_BLOG_ADMIN_PAYLOAD, getStoredLiveCsContextKey } from '../../../data/liveCsContexts';

const ACCENTS = {
	cyan: {
		text: 'text-cyan-400',
		bg: 'bg-cyan-500/10',
		border: 'border-cyan-500/20',
		glow: 'shadow-[0_0_20px_rgba(6,182,212,0.08)]'
	},
	blue: {
		text: 'text-blue-400',
		bg: 'bg-blue-500/10',
		border: 'border-blue-500/20',
		glow: 'shadow-[0_0_20px_rgba(59,130,246,0.08)]'
	},
	violet: {
		text: 'text-violet-400',
		bg: 'bg-violet-500/10',
		border: 'border-violet-500/20',
		glow: 'shadow-[0_0_20px_rgba(139,92,246,0.08)]'
	},
	amber: {
		text: 'text-amber-400',
		bg: 'bg-amber-500/10',
		border: 'border-amber-500/20',
		glow: 'shadow-[0_0_20px_rgba(245,158,11,0.08)]'
	},
	emerald: {
		text: 'text-emerald-400',
		bg: 'bg-emerald-500/10',
		border: 'border-emerald-500/20',
		glow: 'shadow-[0_0_20px_rgba(16,185,129,0.08)]'
	},
	rose: {
		text: 'text-rose-400',
		bg: 'bg-rose-500/10',
		border: 'border-rose-500/20',
		glow: 'shadow-[0_0_20px_rgba(244,63,94,0.08)]'
	},
	indigo: {
		text: 'text-indigo-400',
		bg: 'bg-indigo-500/10',
		border: 'border-indigo-500/20',
		glow: 'shadow-[0_0_20px_rgba(99,102,241,0.08)]'
	},
	green: {
		text: 'text-emerald-400',
		bg: 'bg-emerald-500/10',
		border: 'border-emerald-500/20',
		glow: 'shadow-[0_0_20px_rgba(16,185,129,0.08)]'
	},
	red: {
		text: 'text-rose-400',
		bg: 'bg-rose-500/10',
		border: 'border-rose-500/20',
		glow: 'shadow-[0_0_20px_rgba(244,63,94,0.08)]'
	},
	purple: {
		text: 'text-fuchsia-400',
		bg: 'bg-fuchsia-500/10',
		border: 'border-fuchsia-500/20',
		glow: 'shadow-[0_0_20px_rgba(192,38,211,0.08)]'
	},
	teal: {
		text: 'text-teal-400',
		bg: 'bg-teal-500/10',
		border: 'border-teal-500/20',
		glow: 'shadow-[0_0_20px_rgba(20,184,166,0.08)]'
	}
};

const gridVariants = {
	hidden: { opacity: 0, y: 8 },
	visible: {
		opacity: 1,
		y: 0,
		transition: { duration: 0.2, staggerChildren: 0.04 }
	},
	exit: {
		opacity: 0,
		y: -8,
		transition: { duration: 0.15 }
	}
};

const itemVariants = {
	hidden: { opacity: 0, y: 12 },
	visible: { opacity: 1, y: 0, transition: { duration: 0.22 } }
};

const AI_MEMORY_EXACT_KEYS = new Set([
	'saipul_chat_history',
	'saipul_chat_sessions',
	'saipul_chat_backup',
	'saipul_chat_archive',
	'saipul_chat_version',
	'saipul_chat_reports',
	'saipul_chat_anomalies',
	'saipul_chat_summaries_v1',
	'saipul_profile',
	'saipul_feedback_store',
	'saipul_question_stats',
	'saipul_question_counter',
	'saipul_response_evaluations',
	'saipul_analytics_events',
	'saipul_response_metrics',
	'saipul_moderation_flags',
	'saipul_uploaded_data',
	'saipul_file_metadata',
	'saipul_input_training_v1',
	'saipul_benchmark_insights_v1',
	'saipul_benchmark_last_run',
	'saipul_pref_count',
	'saipul_rate',
	'saipul_ai_last_topic',
	'ai_search_history'
]);

function readSaipulSettings() {
	try {
		if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
		const raw = localStorage.getItem(SETTINGS_KEY);
		if (!raw) return { ...DEFAULT_SETTINGS };
		const parsed = JSON.parse(raw);
		return { ...DEFAULT_SETTINGS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
	} catch {
		return { ...DEFAULT_SETTINGS };
	}
}

function formatBytes(totalBytes) {
	if (totalBytes < 1024) return `${totalBytes} B`;
	if (totalBytes < 1048576) return `${(totalBytes / 1024).toFixed(1)} KB`;
	return `${(totalBytes / 1048576).toFixed(1)} MB`;
}

function computeBrowserStorageStats() {
	let totalBytes = 0;
	let totalKeys = 0;

	try {
		if (typeof localStorage !== 'undefined') {
			totalKeys += localStorage.length;
			for (let i = 0; i < localStorage.length; i++) {
				const key = localStorage.key(i);
				if (key) {
					const val = localStorage.getItem(key) || '';
					totalBytes += (val.length + key.length) * 2;
				}
			}
		}
		if (typeof sessionStorage !== 'undefined') {
			totalKeys += sessionStorage.length;
			for (let i = 0; i < sessionStorage.length; i++) {
				const key = sessionStorage.key(i);
				if (key) {
					const val = sessionStorage.getItem(key) || '';
					totalBytes += (val.length + key.length) * 2;
				}
			}
		}
	} catch {
		return { sizeLabel: 'Unavailable', keyCount: 0 };
	}

	return {
		sizeLabel: formatBytes(totalBytes),
		keyCount: totalKeys
	};
}


const LIVE_CS_ICONS = { FileText, ShieldCheck, Cpu, KeyRound, MessageCircle, Mail, EyeOff, FileLock2, BookOpen, Sparkles, Database, Globe, Layers, Zap };

function LiveCsIcon({ name, size = 20, className }) {
	const Icon = LIVE_CS_ICONS[name] || ShieldCheck;
	return <Icon size={size} className={className} aria-hidden="true" />;
}

function InfoCard({ id, icon, title, category, children, accent = 'cyan', highlighted = false, highlightLabel }) {
	const styles = ACCENTS[accent] || ACCENTS.cyan;
	return (
		<motion.article
			variants={itemVariants}
			whileHover={{ y: -2 }}
			id={id}
			className={`bg-white/[0.03] backdrop-blur-sm border ${styles.border} ${styles.glow} hover:bg-white/[0.045] rounded-2xl p-4 sm:p-5 transition-colors duration-300 flex flex-col h-full ${highlighted ? 'ring-2 ring-cyan-400/70 border-cyan-300/70 scroll-mt-28' : ''}`}
		>
			<div className="flex items-start justify-between gap-3 mb-3.5">
				<div className={`${styles.text} p-2.5 ${styles.bg} rounded-xl shrink-0 border border-white/[0.05]`}>
					<LiveCsIcon name={icon} size={20} />
				</div>
				{category && (
					<span className="text-[10px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded-full bg-white/[0.04] text-gray-300 border border-white/[0.08] text-right leading-tight max-w-[68%] truncate">
						{category}
					</span>
				)}
			</div>
			<h3 className="font-semibold text-white/95 tracking-tight text-[15px] sm:text-base leading-snug">
				{title}
			</h3>
			<p className="mt-2 text-[13px] sm:text-sm text-gray-400 leading-relaxed font-light">
				{children}
			</p>
			{highlighted && highlightLabel && (
				<span className="mt-3 inline-flex w-fit items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
					{highlightLabel}
				</span>
			)}
		</motion.article>
	);
}

function SettingsChip({ to, icon, label, subtitle }) {
	return (
		<Link
			to={to}
			className="group flex items-center justify-between gap-3 p-2.5 px-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] hover:border-cyan-500/35 transition-all min-w-0"
		>
			<div className="flex items-center gap-3 min-w-0">
				<div className="text-gray-400 group-hover:text-cyan-400 transition-colors shrink-0">
					{icon}
				</div>
				<div className="min-w-0">
					<div className="text-xs font-medium text-gray-200 group-hover:text-cyan-300 transition-colors truncate">
						{label}
					</div>
					{subtitle && (
						<div className="text-[11px] text-gray-500 truncate mt-0.5">{subtitle}</div>
					)}
				</div>
			</div>
			<ChevronRight
				size={14}
				className="text-gray-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all shrink-0"
			/>
		</Link>
	);
}

function PrivacyToggleRow({ id, label, description, checked, onToggle }) {
	return (
		<div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
			<div className="min-w-0">
				<label htmlFor={id} className="block text-xs font-semibold text-gray-100 cursor-pointer">
					{label}
				</label>
				<p className="text-[11px] text-gray-400 mt-0.5 leading-snug">{description}</p>
			</div>
			<button
				id={id}
				type="button"
				role="switch"
				aria-checked={Boolean(checked)}
				onClick={() => onToggle(!checked)}
				className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-cyan-400/50 ${
					checked
						? 'bg-cyan-500/80 border-cyan-400/60'
						: 'bg-slate-700/80 border-white/10'
				}`}
			>
				<span
					className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 mt-[1px] ${
						checked ? 'translate-x-5' : 'translate-x-0.5'
					}`}
				/>
			</button>
		</div>
	);
}

// Pemeriksaan nyata di halaman yang sedang terbuka: hitung skrip pihak
// ketiga yang benar-benar dimuat dokumen, dan keberadaan cache house ads.
function countThirdPartyAdScripts() {
	try {
		const pattern = /(googlesyndication|doubleclick|google-analytics\.com|googletagmanager\.com|connect\.facebook\.net)/i;
		return Array.from(document.scripts || []).filter((s) => pattern.test(s.src || '')).length;
	} catch {
		return 0;
	}
}

function detectHouseAdCache() {
	try {
		return Boolean(localStorage.getItem('saipul_site_ads_cache_v1'));
	} catch {
		return false;
	}
}

function PrivacyStatusWidget({ user, settings, storageStats, onRefreshStats, title = 'Status Privasi Peramban' }) {
	const [adScriptCount, setAdScriptCount] = useState(() => countThirdPartyAdScripts());
	const [hasHouseAdCache, setHasHouseAdCache] = useState(() => detectHouseAdCache());
	const [lastCheckedAt, setLastCheckedAt] = useState(() => new Date());

	const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
	const privacyModeActive = Boolean(settings?.privacyMode);

	const handleRescan = () => {
		setAdScriptCount(countThirdPartyAdScripts());
		setHasHouseAdCache(detectHouseAdCache());
		setLastCheckedAt(new Date());
		onRefreshStats();
	};

	const statusRows = [
		{
			icon: <Globe size={13} className="text-gray-500 shrink-0" />,
			label: 'Transport Layer',
			value: isHttps ? 'HTTPS (TLS Encrypted)' : 'Local HTTP Mode',
			valueClass: isHttps ? 'text-emerald-400' : 'text-cyan-400',
			pulseClass: isHttps ? 'bg-emerald-500' : 'bg-cyan-400'
		},
		{
			icon: <EyeOff size={13} className="text-gray-500 shrink-0" />,
			label: 'Mode Privasi AI',
			value: privacyModeActive ? 'Aktif (Incognito)' : 'Standar (Auto-Save Lokal)',
			valueClass: privacyModeActive ? 'text-emerald-400' : 'text-amber-300'
		},
		{
			icon: <UserCheck size={13} className="text-gray-500 shrink-0" />,
			label: 'Sesi Autentikasi',
			value: user ? 'Terautentikasi (JWT)' : 'Mode Tamu (Anonim)',
			valueClass: user ? 'text-cyan-400' : 'text-gray-300'
		},
		{
			icon: <ShieldCheck size={13} className="text-gray-500 shrink-0" />,
			label: 'Skrip Iklan Pihak Ketiga',
			value: `${adScriptCount} terdeteksi di halaman ini`,
			valueClass: adScriptCount > 0 ? 'text-amber-300' : 'text-emerald-400'
		},
		{
			icon: <Sparkles size={13} className="text-gray-500 shrink-0" />,
			label: 'Cache Iklan Rumah',
			value: hasHouseAdCache ? 'Ada cache iklan di perangkat ini' : 'Tidak ada cache iklan rumah',
			valueClass: 'text-gray-300'
		},
		{
			icon: <Database size={13} className="text-gray-500 shrink-0" />,
			label: 'Jejak Storage Lokal',
			value: `${storageStats.sizeLabel} (${storageStats.keyCount} item)`,
			valueClass: 'text-gray-200 font-mono'
		}
	];

	return (
		<div className="bg-white/[0.025] border border-white/[0.07] p-5 sm:p-6 rounded-2xl relative overflow-hidden group h-full flex flex-col justify-between">
			<div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity pointer-events-none">
				<Fingerprint size={115} />
			</div>

			<div>
				<div className="flex flex-wrap items-center justify-between gap-2 mb-5">
					<h2 className="text-sm font-semibold text-white/95 flex items-center gap-2 min-w-0">
						<Fingerprint size={16} className="text-cyan-400 shrink-0" />
						<span className="truncate">{title}</span>
					</h2>
					<span
						className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border shrink-0 ${
							privacyModeActive
								? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
								: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/25'
						}`}
					>
						{privacyModeActive ? 'INCOGNITO ON' : 'LOCAL-FIRST'}
					</span>
				</div>

				<div className="space-y-3 text-xs">
					{statusRows.map((row) => (
						<div key={row.label} className="flex items-center justify-between gap-3 min-w-0">
							<div className="flex items-center gap-2 text-gray-400 font-light shrink-0">
								{row.icon}
								<span>{row.label}</span>
							</div>
							<div className="flex items-center gap-1.5 min-w-0">
								{row.pulseClass && (
									<span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${row.pulseClass}`} />
								)}
								<span className={`text-[11px] font-semibold tracking-tight truncate text-right ${row.valueClass}`}>
									{row.value}
								</span>
							</div>
						</div>
					))}
				</div>
			</div>

			<div className="pt-4 mt-5 border-t border-white/[0.06]">
				<div className="flex items-center justify-between gap-2 text-[11px] text-gray-500">
					<span>
						Diperiksa langsung di klien pukul{' '}
						{lastCheckedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
					</span>
					<button
						type="button"
						onClick={handleRescan}
						className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer transition-colors"
					>
						<RefreshCw size={12} />
						<span>Periksa Ulang</span>
					</button>
				</div>
			</div>
		</div>
	);
}

export default function Privasi() {
	const auth = useAuth() || {};
	const user = auth.user || null;

	const [searchParams] = useSearchParams();
	const fromContextId = searchParams.get('from');
	const rawFromContext = getLiveCsContext(fromContextId);
	const isGatedCandidate = isGatedLiveCsContext(rawFromContext?.id);
	const gatedEncKey = rawFromContext?.id === 'blog-admin' ? LIVE_CS_BLOG_ADMIN_ENC_KEY : LIVE_CS_MAINTENANCE_ENC_KEY;
	const gatedSourcePayload = rawFromContext?.id === 'blog-admin' ? LIVE_CS_BLOG_ADMIN_PAYLOAD : LIVE_CS_MAINTENANCE_PAYLOAD;
	const [contextUnlocked, setContextUnlocked] = useState(false);
	const [contextIntro, setContextIntro] = useState('');
	const [contextLoginPath, setContextLoginPath] = useState('');
	// Konteks maintenance terenkripsi AES-GCM: fromContext baru terisi setelah
	// kunci sesi dari halaman login maintenance berhasil mendekripsinya.
	// URL langsung (tanpa kunci) tidak pernah mengaktifkan konteks ini.
	const fromContext = !isGatedCandidate ? rawFromContext : contextUnlocked ? rawFromContext : null;
	const fromAction = searchParams.get('action') || '';
	const contextQuery = fromContext ? `?from=${encodeURIComponent(searchParams.get('from'))}&action=${encodeURIComponent(fromAction)}` : '';
	const [activeCategory, setActiveCategory] = useState(() => rawFromContext?.privacyCategory || 'Semua');
	const [settings, setSettings] = useState(() => readSaipulSettings());
	const [pendingAction, setPendingAction] = useState(null); // null | 'ai' | 'all'
	const [actionFeedback, setActionFeedback] = useState(null);
	const [storageStats, setStorageStats] = useState(() => computeBrowserStorageStats());
	const { pageConfig: liveCsPage } = useLiveCsContent('privacy');
	const pageTexts = liveCsPage.texts || DEFAULT_PRIVACY_TEXTS;
	const enabledPrinciples = useMemo(() => (liveCsPage.principles || []).filter((i) => i.enabled !== false), [liveCsPage.principles]);
	// Kartu khusus maintenance hanya tampil di konteks maintenance yang tergate sesi.
	const enabledCards = useMemo(
		() => (liveCsPage.cards || []).filter((i) => i.enabled !== false && (fromContext?.id === 'maintenance-admin' || i.id !== 'maintenance_telemetry')),
		[liveCsPage.cards, fromContext]
	);
	const enabledMatrix = useMemo(() => (liveCsPage.matrix || []).filter((i) => i.enabled !== false), [liveCsPage.matrix]);
	const enabledRights = useMemo(() => (liveCsPage.rights || []).filter((i) => i.enabled !== false), [liveCsPage.rights]);
	const privacyCategories = useMemo(
		() => ['Semua', ...new Set(enabledCards.map((c) => c.category).filter(Boolean))],
		[enabledCards]
	);

	const refreshStorageStats = useCallback(() => {
		setStorageStats(computeBrowserStorageStats());
	}, []);

	useEffect(() => {
		if (!fromContext) {
			if (!isGatedCandidate) window.scrollTo(0, 0);
			return undefined;
		}
		const timer = setTimeout(() => {
			const firstId = fromContext.privacyCardIds.find((id) => document.getElementById(`livecs-card-${id}`));
			const el = firstId ? document.getElementById(`livecs-card-${firstId}`) : null;
			if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
			else window.scrollTo(0, 0);
		}, 450);
		return () => clearTimeout(timer);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Dekripsi konteks maintenance: kunci hanya ada bila pengguna tiba dari
	// klik tautan di halaman login maintenance. Gagal dekripsi = tetap publik.
	useEffect(() => {
		if (!isGatedCandidate) return undefined;
		let cancelled = false;
		(async () => {
			try {
				if (!hasLiveCsContextAccess(fromContextId)) throw new Error('Gate sesi tidak ada.');
				const dbRes = await fetchLiveCsMaintenancePayload(gatedEncKey);
				const payload = await decryptLiveCsPayload(getStoredLiveCsContextKey(), dbRes?.payload || gatedSourcePayload);
				if (cancelled) return;
				setContextIntro(payload.privacyIntro || '');
				setContextLoginPath(payload.loginPath || '');
				setContextUnlocked(true);
				setTimeout(() => {
					const firstId = rawFromContext.privacyCardIds.find((id) => document.getElementById(`livecs-card-${id}`));
					const el = firstId ? document.getElementById(`livecs-card-${firstId}`) : null;
					if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
				}, 500);
			} catch {
				if (!cancelled) setActiveCategory('Semua');
			}
		})();
		return () => {
			cancelled = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		const syncAll = () => {
			setSettings(readSaipulSettings());
			setStorageStats(computeBrowserStorageStats());
		};
		const syncStorageOnly = () => {
			setStorageStats(computeBrowserStorageStats());
		};
		window.addEventListener('storage', syncAll);
		window.addEventListener('saipul_settings_updated', syncAll);
		window.addEventListener('saipul_chat_cleared', syncStorageOnly);
		return () => {
			window.removeEventListener('storage', syncAll);
			window.removeEventListener('saipul_settings_updated', syncAll);
			window.removeEventListener('saipul_chat_cleared', syncStorageOnly);
		};
	}, []);

	useEffect(() => {
		if (!actionFeedback) return undefined;
		const timer = setTimeout(() => setActionFeedback(null), 5000);
		return () => clearTimeout(timer);
	}, [actionFeedback]);

	const updateSaipulSetting = useCallback((key, value) => {
		try {
			const current = readSaipulSettings();
			const next = { ...current, [key]: value };
			localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
			setSettings(next);
			setStorageStats(computeBrowserStorageStats());
			window.dispatchEvent(new Event('storage'));
			window.dispatchEvent(
				new CustomEvent('saipul_settings_updated', {
					detail: { key, value, settings: next }
				})
			);
			setActionFeedback({
				type: 'success',
				message:
					key === 'privacyMode'
						? value
							? 'Mode Privasi SaipulAI diaktifkan. Percakapan baru tidak akan disimpan ke penyimpanan lokal.'
							: 'Mode Privasi SaipulAI dimatikan. Auto-save lokal kembali mengikuti pengaturan Anda.'
						: value
							? 'Telemetri lokal diaktifkan (disimpan hanya di peramban Anda).'
							: 'Telemetri lokal dinonaktifkan.'
			});
		} catch {
			setActionFeedback({
				type: 'error',
				message: 'Tidak dapat memperbarui pengaturan di penyimpanan browser.'
			});
		}
	}, []);

	const executeClearAiMemory = useCallback(() => {
		try {
			const keysToRemove = [];
			if (typeof localStorage !== 'undefined') {
				for (let i = 0; i < localStorage.length; i++) {
					const key = localStorage.key(i);
					if (!key) continue;
					const lower = key.toLowerCase();
					if (lower === SETTINGS_KEY) continue;
					const isAiKey =
						AI_MEMORY_EXACT_KEYS.has(lower) ||
						lower.startsWith('saipul_chat_') ||
						lower.startsWith('ai_');
					if (isAiKey) {
						keysToRemove.push(key);
					}
				}
				keysToRemove.forEach((k) => localStorage.removeItem(k));
			}

			if (typeof sessionStorage !== 'undefined') {
				sessionStorage.removeItem('saipul_ai_session_memory');
				sessionStorage.removeItem('aiQueries');
			}

			setStorageStats(computeBrowserStorageStats());
			window.dispatchEvent(new Event('storage'));
			window.dispatchEvent(new CustomEvent('saipul_chat_cleared'));
			setPendingAction(null);
			setActionFeedback({
				type: 'success',
				message:
					keysToRemove.length > 0
						? `Berhasil menghapus ${keysToRemove.length} entri memori, riwayat, & berkas lokal SaipulAI. Pengaturan dan sesi login tetap dipertahankan.`
						: 'Memori SaipulAI di browser sudah bersih. Pengaturan dan sesi login tetap aman.'
			});
		} catch {
			setPendingAction(null);
			setActionFeedback({
				type: 'error',
				message: 'Gagal menghapus memori SaipulAI dari penyimpanan browser.'
			});
		}
	}, []);

	const executeClearAllStorage = useCallback(() => {
		try {
			if (typeof localStorage !== 'undefined') localStorage.clear();
			if (typeof sessionStorage !== 'undefined') sessionStorage.clear();
			setSettings(readSaipulSettings());
			setStorageStats(computeBrowserStorageStats());
			window.dispatchEvent(new Event('storage'));
			window.dispatchEvent(new CustomEvent('saipul_chat_cleared'));
			setPendingAction(null);
			setActionFeedback({
				type: 'success',
				message: 'Seluruh penyimpanan lokal (localStorage & sessionStorage) berhasil dibersihkan. Memuat ulang halaman...'
			});
			setTimeout(() => {
				window.location.reload();
			}, 750);
		} catch {
			setPendingAction(null);
			setActionFeedback({
				type: 'error',
				message: 'Gagal membersihkan penyimpanan browser secara otomatis.'
			});
		}
	}, []);

	const categoryCounts = useMemo(() => {
		const counts = { Semua: enabledCards.length };
		for (const card of enabledCards) {
			counts[card.category] = (counts[card.category] || 0) + 1;
		}
		return counts;
	}, [enabledCards]);

	const filteredCards = useMemo(
		() =>
			activeCategory === 'Semua'
				? enabledCards
				: enabledCards.filter((card) => card.category === activeCategory),
		[activeCategory, enabledCards]
	);

	const cardsGridColsClass =
		filteredCards.length <= 2 || filteredCards.length === 4
			? 'grid-cols-1 md:grid-cols-2'
			: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

	return (
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			transition={{ duration: 0.35, ease: 'easeOut' }}
			className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 sm:py-10 lg:pb-24 min-h-screen"
		>
			<SEO
				title={pageTexts.seoTitle}
				description={pageTexts.seoDescription}
				keywords="Privasi, Kebijakan Privasi, Privacy Policy, Syaiful Mukmin"
				canonicalPath="/live-cs/privacy"
			/>
			{/* Breadcrumb & Cross-Navigation Bar */}
			<nav
				aria-label="Breadcrumb"
				className="flex flex-wrap items-center justify-between gap-3 mb-6 text-xs text-gray-400"
			>
				<div className="flex items-center gap-2 min-w-0">
					<Link to="/" className="hover:text-cyan-300 transition-colors">
						Beranda
					</Link>
					<ChevronRight size={13} className="text-gray-600 shrink-0" />
					<Link to="/help/docs" className="hover:text-cyan-300 transition-colors">
						Bantuan
					</Link>
					<ChevronRight size={13} className="text-gray-600 shrink-0" />
					<span className="text-cyan-300 font-medium truncate">{pageTexts.breadcrumbCurrent}</span>
				</div>

				<div className="flex items-center gap-2 flex-wrap">
					<a
						href="#privacy-controls"
						className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-cyan-300 hover:bg-white/[0.08] transition-colors"
					>
						<Settings size={12} />
						<span>{pageTexts.mobileControlsLabel}</span>
					</a>
					<Link
						to={`/live-cs/security${contextQuery}`}
						className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/20 transition-colors"
					>
						<span>{pageTexts.quickSecurityLabel}</span>
						<ArrowRight size={12} />
					</Link>
				</div>
			</nav>

			{fromContext && (
				<div className="mb-8 bg-gradient-to-r from-cyan-500/10 via-blue-500/5 to-cyan-500/10 border border-cyan-500/30 rounded-2xl p-4 sm:px-5 sm:py-4 flex items-start gap-3.5">
					<div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/25 text-cyan-400 shrink-0">
						<Fingerprint size={18} />
					</div>
					<div className="text-xs sm:text-[13px] text-cyan-100/85 leading-relaxed">
						<p className="font-bold text-cyan-300 uppercase tracking-wider">
							{fromContext.label} — Anda datang dari halaman {fromAction === 'register' ? 'pendaftaran' : fromAction === 'reset' ? 'atur ulang kata sandi' : 'login'}
						</p>
						<p className="mt-1.5">{contextIntro || fromContext.privacyIntro}</p>
						<p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
							<Link to={isGatedCandidate ? contextLoginPath || '/' : getLiveCsContextBackPath(fromContext, fromAction)} className="inline-flex items-center gap-1 font-semibold text-cyan-200 decoration-cyan-500/40 hover:text-white underline underline-offset-2">
								Kembali ke {fromAction === 'register' ? 'pendaftaran' : 'login'} {fromContext.label}
								<ArrowRight size={12} />
							</Link>
							<button type="button" onClick={() => setActiveCategory('Semua')} className="font-semibold text-cyan-200 decoration-cyan-500/40 hover:text-white underline underline-offset-2 cursor-pointer">
								Tampilkan semua kategori
							</button>
						</p>
					</div>
				</div>
			)}

			{/* Hero Header */}
			<header className="mb-8 flex flex-col md:flex-row items-center md:items-start justify-between gap-5 text-center md:text-left">
				<div className="flex flex-col md:flex-row items-center md:items-start gap-4 sm:gap-6">
					<div className="relative shrink-0">
						<div className="absolute inset-0 bg-cyan-500/25 blur-2xl rounded-full" />
						<div className="relative bg-gradient-to-br from-cyan-600 to-blue-600 p-3.5 sm:p-4 rounded-2xl shadow-xl shadow-cyan-500/15 border border-white/10">
							<Fingerprint color="white" size={30} strokeWidth={2.2} />
						</div>
					</div>
					<div>
						<div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-gray-300 mb-2.5">
							<span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
							<span>{pageTexts.heroBadge}</span>
						</div>
						<h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white uppercase">
							{pageTexts.heroTitleA}{' '}
							<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400">
								{pageTexts.heroTitleB}
							</span>
						</h1>
						<p className="mt-2 text-gray-400 max-w-2xl text-sm sm:text-base font-light leading-relaxed">
							{pageTexts.heroSubtitle}
						</p>
					</div>
				</div>
			</header>

			{/* Public Notice Banner (Factual reminder about /contact & /Live-Discussion) */}
			<div className="mb-8 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 border border-amber-500/25 rounded-2xl p-4 sm:px-5 sm:py-4 flex items-start sm:items-center gap-3.5">
				<div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-400 shrink-0">
					<AlertTriangle size={18} />
				</div>
				<div className="text-xs sm:text-[13px] text-amber-100/85 leading-relaxed">
					<span className="font-bold text-amber-300 uppercase tracking-wider mr-2">{pageTexts.alertTitle}</span>
					{pageTexts.alertText}
				</div>
			</div>

			{/* 3 Core Principles Strip */}
			<section className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
				{enabledPrinciples.map((item) => (
					<InfoCard
						key={item.id}
						icon={item.icon}
						title={item.title}
						category={item.category}
						accent={item.accent}
					>
						{item.desc}
					</InfoCard>
				))}
			</section>

			{/* Main Responsive Grid Layout:
			    - Mobile (< lg): 1) Status Privasi -> 2) Kartu Cakupan & Filter -> 3) Kontrol Privasi & Hak Data -> 4) Matriks Transparansi -> 5) Hak UU PDP
			    - Desktop (lg+): Row 1 [Status (5) | Kontrol & Akses Cepat (7)], Row 2 [Kartu Cakupan (12)], Row 3 [Matriks Transparansi (12)], Row 4 [Hak UU PDP (12)] */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
				{/* 1. Live Browser Privacy Status */}
				<section className="order-1 lg:col-span-5">
					<PrivacyStatusWidget
						title={pageTexts.statusTitle}
						user={user}
						settings={settings}
						storageStats={storageStats}
						onRefreshStats={refreshStorageStats}
					/>
				</section>

				{/* 2. Interactive Privacy Controls, Quick Links & PDP Request */}
				<aside
					id="privacy-controls"
					className="order-3 lg:order-2 lg:col-span-7 bg-white/[0.025] border border-white/[0.07] p-5 sm:p-6 rounded-2xl flex flex-col justify-between scroll-mt-24"
				>
					<div>
						<div className="flex flex-wrap items-center justify-between gap-2 mb-4">
							<h2 className="text-sm font-semibold text-white/95 flex items-center gap-2">
								<Zap size={16} className="text-cyan-400 shrink-0" />
								<span>{pageTexts.controlsTitle}</span>
							</h2>
							<span className="text-[10px] font-mono uppercase tracking-wider text-gray-500">
								Kontrol Real-Time
							</span>
						</div>

						<div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
							{/* Sub-column A: Interactive Switches + Accurate Quick Links */}
							<div className="space-y-2.5">
								<PrivacyToggleRow
									id="privacy-mode-toggle"
									label={pageTexts.togglePrivacyLabel}
									description={pageTexts.togglePrivacyDesc}
									checked={settings.privacyMode}
									onToggle={(val) => updateSaipulSetting('privacyMode', val)}
								/>
								<PrivacyToggleRow
									id="local-analytics-toggle"
									label={pageTexts.toggleAnalyticsLabel}
									description={pageTexts.toggleAnalyticsDesc}
									checked={settings.enableAnalytics}
									onToggle={(val) => updateSaipulSetting('enableAnalytics', val)}
								/>

								<div className="pt-1 space-y-2">
									<SettingsChip
										to={user ? '/Live-Discussion/profile' : '/Live-Discussion/login'}
										icon={<UserCheck size={14} />}
										label={user ? pageTexts.quickProfileLabelUser : pageTexts.quickProfileLabelGuest}
										subtitle={user ? pageTexts.quickProfileSubtitleUser : pageTexts.quickProfileSubtitleGuest}
									/>
									<SettingsChip
										to="/help/chatbot/settings/privacy"
										icon={<Settings size={14} />}
										label={pageTexts.quickAiLabel}
										subtitle={pageTexts.quickAiSubtitle}
									/>
									<SettingsChip
										to={`/live-cs/security${contextQuery}`}
										icon={<ShieldCheck size={14} />}
										label={pageTexts.quickSecurityLabel}
										subtitle={pageTexts.quickSecuritySubtitle}
									/>
								</div>
							</div>

							{/* Sub-column B: Data Erasure Tools + Official PDP Request */}
							<div className="flex flex-col justify-between gap-3.5">
								<div className="space-y-2.5">
									<button
										type="button"
										onClick={() => setPendingAction((prev) => (prev === 'ai' ? null : 'ai'))}
										className="w-full flex items-center justify-between gap-3 p-3 px-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/15 transition-all text-left cursor-pointer group"
									>
										<div className="min-w-0">
											<div className="text-xs font-semibold text-amber-300">
												{pageTexts.clearAiLabel}
											</div>
											<div className="text-[11px] text-gray-400">
												{pageTexts.clearAiDesc}
											</div>
										</div>
										<RefreshCw
											size={14}
											className="text-amber-400 group-hover:rotate-180 transition-transform duration-500 shrink-0"
										/>
									</button>

									<button
										type="button"
										onClick={() => setPendingAction((prev) => (prev === 'all' ? null : 'all'))}
										className="w-full flex items-center justify-between gap-3 p-3 px-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/15 transition-all text-left cursor-pointer group"
									>
										<div className="min-w-0">
											<div className="text-xs font-bold text-rose-400 group-hover:text-rose-300">
												{pageTexts.clearAllLabel}
											</div>
											<div className="text-[11px] text-gray-400">
												{pageTexts.clearAllDesc}
											</div>
										</div>
										<Trash2 size={14} className="text-rose-400 shrink-0" />
									</button>

									<AnimatePresence>
										{pendingAction && (
											<motion.div
												initial={{ opacity: 0, height: 0 }}
												animate={{ opacity: 1, height: 'auto' }}
												exit={{ opacity: 0, height: 0 }}
												className="overflow-hidden"
											>
												<div
													className={`p-3 rounded-xl border text-xs space-y-2.5 ${
														pendingAction === 'all'
															? 'bg-rose-950/40 border-rose-500/35 text-rose-100'
															: 'bg-amber-950/40 border-amber-500/35 text-amber-100'
													}`}
												>
													<p className="leading-relaxed">
														{pendingAction === 'ai'
															? pageTexts.clearAiConfirm
															: pageTexts.clearAllConfirm}
													</p>
													<div className="flex items-center justify-end gap-2">
														<button
															type="button"
															onClick={() => setPendingAction(null)}
															className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-gray-200 font-medium cursor-pointer transition-colors"
														>
															Batal
														</button>
														<button
															type="button"
															onClick={
																pendingAction === 'ai'
																	? executeClearAiMemory
																	: executeClearAllStorage
															}
															className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
																pendingAction === 'all'
																	? 'bg-rose-500 hover:bg-rose-400 text-white'
																	: 'bg-amber-500 hover:bg-amber-400 text-slate-950'
															}`}
														>
															{pendingAction === 'ai' ? 'Ya, Bersihkan' : 'Ya, Reset Semua'}
														</button>
													</div>
												</div>
											</motion.div>
										)}
									</AnimatePresence>

									{actionFeedback && (
										<div
											role="status"
											className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
												actionFeedback.type === 'success'
													? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
													: 'bg-rose-500/10 border-rose-500/30 text-rose-200'
											}`}
										>
											<CheckCircle2 size={15} className="shrink-0 mt-0.5" />
											<span className="leading-relaxed">{actionFeedback.message}</span>
										</div>
									)}
								</div>

								{/* Permohonan Hak Data (Official Owner Email) */}
								<div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.05]">
									<div className="flex items-center gap-2 mb-1.5">
										<Mail size={13} className="text-cyan-400 shrink-0" />
										<span className="text-[11px] font-bold text-white/85 uppercase tracking-wider">
											{pageTexts.pdpTitle}
										</span>
									</div>
									<p className="text-[11px] text-gray-400 leading-relaxed mb-2">
										{pageTexts.pdpBody}{' '}
										<span className="text-cyan-300 font-mono text-[10px]">{pageTexts.pdpSubject.split(']')[0] + ']'}</span> {pageTexts.pdpBodyAfter}
									</p>
									<a
										href={`mailto:${pageTexts.contactEmail}?subject=${encodeURIComponent(pageTexts.pdpSubject)}`}
										className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-300 hover:text-cyan-200 hover:underline bg-cyan-500/10 px-3 py-1.5 rounded-lg border border-cyan-500/20 break-all max-w-full"
									>
										<span>{pageTexts.contactEmail}</span>
									</a>
									<div className="mt-1.5 text-[10px] text-gray-500">
										{pageTexts.pdpResponseTime}
									</div>
								</div>
							</div>
						</div>
					</div>
				</aside>

				{/* 3. Detailed Privacy Scope Cards + Wrapped Filter Tabs */}
				<section className="order-2 lg:order-3 lg:col-span-12 pt-2">
					<div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
						<div>
							<h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
								{pageTexts.scopeTitle}
							</h2>
							<p className="text-xs sm:text-sm text-gray-400 mt-0.5">
								Menampilkan {filteredCards.length} dari {enabledCards.length} detail kebijakan berbasis implementasi aktual
							</p>
						</div>
					</div>

					{/* Wrapped Filter Tabs (clean on both Mobile & Desktop, no clipped horizontal scroll) */}
					<div
						role="group"
						aria-label="Filter kategori privasi"
						className="flex flex-wrap items-center gap-2 mb-6"
					>
						{privacyCategories.map((cat) => {
							const isActive = activeCategory === cat;
							return (
								<button
									key={cat}
									type="button"
									aria-pressed={isActive}
									onClick={() => setActiveCategory(cat)}
									className={`inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-xl font-medium transition-all cursor-pointer ${
										isActive
											? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 shadow-[0_0_15px_rgba(6,182,212,0.18)]'
											: 'bg-white/[0.03] text-gray-400 border border-white/[0.07] hover:bg-white/[0.06] hover:text-white'
									}`}
								>
									<span>{cat}</span>
									<span
										className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
											isActive
												? 'bg-cyan-500/30 text-cyan-100'
												: 'bg-white/[0.05] text-gray-500'
										}`}
									>
										{categoryCounts[cat] || 0}
									</span>
								</button>
							);
						})}
					</div>

					<AnimatePresence mode="wait" initial={false}>
						<motion.div
							key={activeCategory}
							variants={gridVariants}
							initial="hidden"
							animate="visible"
							exit="exit"
							className={`grid ${cardsGridColsClass} gap-4 sm:gap-5`}
						>
							{filteredCards.map((card) => (
								<InfoCard
									key={card.id}
									icon={card.icon}
									title={card.title}
									category={card.category}
									accent={card.accent}
									id={`livecs-card-${card.id}`}
									highlighted={(fromContext?.privacyCardIds || []).includes(card.id)}
									highlightLabel={fromContext ? `Relevan untuk ${fromContext.label}` : undefined}
								>
									{card.desc}
								</InfoCard>
							))}
						</motion.div>
					</AnimatePresence>
				</section>

				{/* 4. Data Transparency Matrix (Stacked cards on Mobile, Clean Table on Desktop) */}
				<section className="order-4 lg:col-span-12 pt-2">
					<div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
						<div>
							<h2 className="text-lg sm:text-xl font-bold text-white tracking-tight flex items-center gap-2">
								<Layers size={18} className="text-cyan-400 shrink-0" />
								<span>{pageTexts.matrixTitle}</span>
							</h2>
							<p className="text-xs sm:text-sm text-gray-400 mt-0.5">
								{pageTexts.matrixSubtitle}
							</p>
						</div>
					</div>

					{/* Mobile Stacked Cards */}
					<div className="grid grid-cols-1 gap-3.5 md:hidden">
						{enabledMatrix.map((row) => (
							<div
								key={row.feature}
								className="p-4 rounded-2xl bg-white/[0.025] border border-white/[0.07] space-y-2.5 text-xs"
							>
								<div className="font-semibold text-cyan-300 text-sm">{row.feature}</div>
								<div>
									<span className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold block">
										Data Diproses
									</span>
									<p className="text-gray-300 font-light mt-0.5 leading-relaxed">{row.data}</p>
								</div>
								<div>
									<span className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold block">
										Lokasi &amp; Retensi
									</span>
									<p className="text-gray-400 font-light mt-0.5 leading-relaxed">{row.storage}</p>
								</div>
								<div>
									<span className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold block">
										Visibilitas
									</span>
									<p className="text-gray-400 font-light mt-0.5 leading-relaxed">{row.visibility}</p>
								</div>
								<div className="pt-2 border-t border-white/[0.06]">
									<span className="text-[10px] uppercase tracking-wider text-emerald-400/80 font-semibold block">
										Kontrol Anda
									</span>
									<p className="text-gray-300 font-light mt-0.5 leading-relaxed">{row.control}</p>
								</div>
							</div>
						))}
					</div>

					{/* Desktop Structured Table */}
					<div className="hidden md:block rounded-2xl border border-white/[0.07] bg-white/[0.02] overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-white/[0.07] bg-white/[0.03] text-[11px] uppercase tracking-wider text-gray-400">
									<th className="py-3.5 px-4 font-semibold min-w-[155px]">Fitur / Rute</th>
									<th className="py-3.5 px-4 font-semibold">Data yang Diproses</th>
									<th className="py-3.5 px-4 font-semibold">Lokasi Penyimpanan</th>
									<th className="py-3.5 px-4 font-semibold">Visibilitas</th>
									<th className="py-3.5 px-4 font-semibold">Kontrol Pengguna</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-white/[0.05] text-xs">
								{enabledMatrix.map((row) => (
									<tr key={row.feature} className="hover:bg-white/[0.02] transition-colors align-top">
										<td className="py-3.5 px-4 font-semibold text-cyan-300">
											{row.feature}
										</td>
										<td className="py-3.5 px-4 text-gray-300 font-light leading-relaxed">
											{row.data}
										</td>
										<td className="py-3.5 px-4 text-gray-400 font-light leading-relaxed">
											{row.storage}
										</td>
										<td className="py-3.5 px-4 text-gray-400 font-light leading-relaxed">
											{row.visibility}
										</td>
										<td className="py-3.5 px-4 text-emerald-300/90 font-light leading-relaxed">
											{row.control}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</section>

				{/* 5. Hak Anda (UU PDP) */}
				<section className="order-5 lg:col-span-12 border-t border-white/[0.07] pt-8 sm:pt-10 mt-2">
					<div className="flex items-center gap-3 mb-5">
						<div className="h-px flex-1 bg-white/10" />
						<h2 className="text-xs uppercase tracking-[0.2em] font-bold text-gray-400 text-center">
							{pageTexts.rightsTitle}
						</h2>
						<div className="h-px flex-1 bg-white/10" />
					</div>

					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
						{enabledRights.map((item) => (
							<div
								key={item.title}
								className="group p-4 sm:p-5 rounded-2xl bg-white/[0.02] border border-white/[0.05] hover:border-cyan-500/25 transition-colors flex flex-col gap-2"
							>
								<div className="flex items-center gap-2">
									<div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)] shrink-0" />
									<h3 className="text-xs font-bold text-white/90 group-hover:text-cyan-300 transition-colors uppercase tracking-wider">
										{item.title}
									</h3>
								</div>
								<p className="text-xs sm:text-sm text-gray-400 font-light leading-relaxed">
									{item.desc}
								</p>
							</div>
						))}
					</div>
				</section>

				{/* 6. Footer Links & Policy Version Metadata */}
				<footer className="order-6 lg:col-span-12 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
					<div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2">
						<Link to="/help/docs" className="hover:text-cyan-300 transition-colors uppercase tracking-wider font-semibold text-[11px]">
							{pageTexts.footerLinkDocs}
						</Link>
						<Link to={`/live-cs/security${contextQuery}`} className="hover:text-cyan-300 transition-colors uppercase tracking-wider font-semibold text-[11px]">
							{pageTexts.footerLinkSecurity}
						</Link>
						<Link to="/help/commitment" className="hover:text-cyan-300 transition-colors uppercase tracking-wider font-semibold text-[11px]">
							{pageTexts.footerLinkCommitment}
						</Link>
						<Link to="/contact" className="hover:text-cyan-300 transition-colors uppercase tracking-wider font-semibold text-[11px]">
							{pageTexts.footerLinkContact}
						</Link>
					</div>

					<div className="flex items-center gap-2 text-[11px] font-mono text-gray-400">
						<Lock size={12} className="text-emerald-400 shrink-0" />
						<span>{pageTexts.footerVersion}</span>
					</div>
				</footer>
			</div>
		</motion.div>
	);
}
