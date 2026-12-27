import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
	ShieldCheck, Lock, AlertCircle, FileLock2, ChevronRight,
	Settings, Trash2, Activity, Globe, Zap, Cpu, Server, KeyRound,
	UserCheck, MessageSquare, ShieldAlert, CheckCircle2, RefreshCw,
	Mail, FileText, Database, ArrowRight
} from 'lucide-react';
import { useAuth } from '../../../context/useAuth';
import SEO from '../../../components/SEO';
import { useLiveCsContent } from '../../../hooks/useLiveCsContent';
import { fetchLiveCsMaintenancePayload, LIVE_CS_MAINTENANCE_ENC_KEY, LIVE_CS_BLOG_ADMIN_ENC_KEY } from '../../../services/liveCsContentService';
import { DEFAULT_SECURITY_TEXTS } from '../../../data/liveCsContentDefaults';
import { getLiveCsContext, getLiveCsContextBackPath, hasLiveCsContextAccess, isGatedLiveCsContext, decryptLiveCsPayload, LIVE_CS_MAINTENANCE_PAYLOAD, LIVE_CS_BLOG_ADMIN_PAYLOAD, getStoredLiveCsContextKey } from '../../../data/liveCsContexts';

const ACCENTS = {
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
	cyan: {
		text: 'text-cyan-400',
		bg: 'bg-cyan-500/10',
		border: 'border-cyan-500/20',
		glow: 'shadow-[0_0_20px_rgba(6,182,212,0.08)]'
	},
	amber: {
		text: 'text-amber-400',
		bg: 'bg-amber-500/10',
		border: 'border-amber-500/20',
		glow: 'shadow-[0_0_20px_rgba(245,158,11,0.08)]'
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


const CHAT_MEMORY_EXACT_KEYS = new Set([
	'saipul_chat_history',
	'saipul_chat_sessions',
	'saipul_chat_backup',
	'saipul_chat_archive',
	'saipul_chat_version',
	'saipul_chat_reports',
	'saipul_chat_anomalies',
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
	'ai_search_history'
]);



function computeLocalStorageSize() {
	let totalBytes = 0;
	try {
		if (typeof localStorage !== 'undefined') {
			for (let i = 0; i < localStorage.length; i++) {
				const key = localStorage.key(i);
				if (key) {
					const val = localStorage.getItem(key) || '';
					totalBytes += (val.length + key.length) * 2;
				}
			}
		}
	} catch {
		return 'Unavailable';
	}
	if (totalBytes < 1024) return `${totalBytes} B`;
	if (totalBytes < 1048576) return `${(totalBytes / 1024).toFixed(1)} KB`;
	return `${(totalBytes / 1048576).toFixed(1)} MB`;
}

// Snapshot kondisi keamanan yang benar-benar teramati di perangkat ini.
// Hanya membaca keberadaan/nama kunci — isi token tidak pernah dibaca.
function computeSecuritySnapshot() {
	let chatKeyCount = 0;
	let hasAuthToken = false;
	try {
		for (let i = 0; i < localStorage.length; i++) {
			const key = localStorage.key(i);
			if (!key) continue;
			const lower = key.toLowerCase();
			if (lower.startsWith('sb-') && lower.includes('auth-token')) hasAuthToken = true;
			if (
				CHAT_MEMORY_EXACT_KEYS.has(lower) ||
				lower.startsWith('saipul_chat_') ||
				lower.includes('chat_history') ||
				lower.startsWith('ai_')
			) {
				chatKeyCount += 1;
			}
		}
	} catch {
		// storage tidak tersedia di konteks ini
	}
	let privacyMode = false;
	try {
		privacyMode = Boolean(JSON.parse(localStorage.getItem('saipul_settings') || '{}')?.privacyMode);
	} catch {
		privacyMode = false;
	}
	return {
		isHttps: typeof window !== 'undefined' && window.location.protocol === 'https:',
		storageLabel: computeLocalStorageSize(),
		chatKeyCount,
		hasAuthToken,
		privacyMode
	};
}


const LIVE_CS_ICONS = { Lock, Activity, ShieldAlert, Cpu, Zap, FileLock2, Globe, RefreshCw, KeyRound, Server, ShieldCheck, UserCheck, MessageSquare, Mail, Database, FileText };

function LiveCsIcon({ name, size = 20, className }) {
	const Icon = LIVE_CS_ICONS[name] || ShieldCheck;
	return <Icon size={size} className={className} aria-hidden="true" />;
}

function SectionCard({ id, icon, title, category, children, accent = 'indigo', highlighted = false, highlightLabel }) {
	const styles = ACCENTS[accent] || ACCENTS.indigo;
	return (
		<motion.article
			variants={itemVariants}
			whileHover={{ y: -2 }}
			id={id}
			className={`bg-white/[0.03] backdrop-blur-sm border ${styles.border} ${styles.glow} hover:bg-white/[0.045] rounded-2xl p-4 sm:p-5 transition-colors duration-300 flex flex-col h-full ${highlighted ? 'ring-2 ring-indigo-400/70 border-indigo-300/70 scroll-mt-28' : ''}`}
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
				<span className="mt-3 inline-flex w-fit items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-200 border border-indigo-400/40">
					{highlightLabel}
				</span>
			)}
		</motion.article>
	);
}

function SettingsLink({ to, label, subtitle }) {
	return (
		<Link
			to={to}
			className="group flex items-center justify-between gap-3 p-2.5 px-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] hover:border-cyan-500/30 transition-all min-w-0"
		>
			<div className="min-w-0">
				<div className="text-xs font-medium text-gray-200 group-hover:text-cyan-300 transition-colors truncate">
					{label}
				</div>
				{subtitle && (
					<div className="text-[11px] text-gray-500 truncate mt-0.5">{subtitle}</div>
				)}
			</div>
			<ChevronRight
				size={14}
				className="text-gray-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all shrink-0"
			/>
		</Link>
	);
}

function SecurityHealthWidget({ refreshKey, title = 'Security Health Check' }) {
	const [snapshot, setSnapshot] = useState(() => computeSecuritySnapshot());
	const [lastCheckedAt, setLastCheckedAt] = useState(() => new Date());

	const refreshSnapshot = useCallback(() => {
		setSnapshot(computeSecuritySnapshot());
		setLastCheckedAt(new Date());
	}, []);

	useEffect(() => {
		refreshSnapshot();
	}, [refreshKey, refreshSnapshot]);

	useEffect(() => {
		window.addEventListener('storage', refreshSnapshot);
		window.addEventListener('saipul_chat_cleared', refreshSnapshot);
		window.addEventListener('saipul_settings_updated', refreshSnapshot);
		return () => {
			window.removeEventListener('storage', refreshSnapshot);
			window.removeEventListener('saipul_chat_cleared', refreshSnapshot);
			window.removeEventListener('saipul_settings_updated', refreshSnapshot);
		};
	}, [refreshSnapshot]);

	const { isHttps, storageLabel, chatKeyCount, hasAuthToken, privacyMode } = snapshot;

	const healthRows = [
		{
			icon: <Globe size={13} className="text-gray-500 shrink-0" />,
			label: 'Connection',
			value: isHttps ? 'HTTPS aktif di sesi ini' : 'HTTP — mode lokal tidak terenkripsi',
			valueClass: isHttps ? 'text-emerald-400' : 'text-amber-300',
			pulseClass: isHttps ? 'bg-emerald-500' : 'bg-amber-400'
		},
		{
			icon: <ShieldCheck size={13} className="text-gray-500 shrink-0" />,
			label: 'Mode Privasi AI',
			value: privacyMode ? 'Aktif (incognito)' : 'Nonaktif (auto-save lokal)',
			valueClass: privacyMode ? 'text-emerald-400' : 'text-amber-300'
		},
		{
			icon: <KeyRound size={13} className="text-gray-500 shrink-0" />,
			label: 'Token Sesi Login',
			value: hasAuthToken ? 'Terdeteksi di perangkat ini' : 'Tidak ada sesi login aktif',
			valueClass: hasAuthToken ? 'text-cyan-400' : 'text-gray-300'
		},
		{
			icon: <Database size={13} className="text-gray-500 shrink-0" />,
			label: 'Kunci Memori Chat',
			value: `${chatKeyCount} kunci tersimpan`,
			valueClass: chatKeyCount > 0 ? 'text-gray-200 font-mono' : 'text-emerald-400'
		},
		{
			icon: <Zap size={13} className="text-gray-500 shrink-0" />,
			label: 'Storage Size',
			value: storageLabel,
			valueClass: 'text-gray-200 font-mono'
		}
	];

	return (
		<div className="bg-white/[0.025] border border-white/[0.07] p-5 sm:p-6 rounded-2xl relative overflow-hidden group h-full flex flex-col justify-between">
			<div className="absolute -right-4 -top-4 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity pointer-events-none">
				<Activity size={110} />
			</div>

			<div>
				<div className="flex flex-wrap items-center justify-between gap-2 mb-5">
					<h2 className="text-sm font-semibold text-white/95 flex items-center gap-2 min-w-0">
						<Activity size={16} className="text-emerald-400 shrink-0" />
						<span className="truncate">{title}</span>
					</h2>
					<span
						className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border shrink-0 ${
							isHttps
								? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
								: 'bg-amber-500/10 text-amber-300 border-amber-500/25'
						}`}
					>
						{isHttps ? 'TERPERIKSA DI PERANGKAT' : 'MODE HTTP LOKAL'}
					</span>
				</div>

				<div className="space-y-3 text-xs">
					{healthRows.map((row) => (
						<div key={row.label} className="flex items-center justify-between gap-3 min-w-0">
							<div className="flex items-center gap-2 text-gray-400 font-light shrink-0">
								{row.icon}
								<span>{row.label}</span>
							</div>
							<div className="flex items-center gap-1.5 min-w-0">
								{row.pulseClass && (
									<span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${row.pulseClass}`} />
								)}
								<span className={`text-[11px] font-semibold uppercase tracking-tight truncate text-right ${row.valueClass}`}>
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
						Diperiksa langsung di perangkat pukul{' '}
						{lastCheckedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
					</span>
					<button
						type="button"
						onClick={refreshSnapshot}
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

export default function Keamanan() {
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
	const [activeCategory, setActiveCategory] = useState(() => rawFromContext?.securityCategory || 'Semua');
	const [pendingAction, setPendingAction] = useState(null); // null | 'chat' | 'all'
	const [actionFeedback, setActionFeedback] = useState(null);
	const [storageRefreshKey, setStorageRefreshKey] = useState(0);
	const { pageConfig: liveCsPage } = useLiveCsContent('security');
	const pageTexts = liveCsPage.texts || DEFAULT_SECURITY_TEXTS;
	// Kartu khusus maintenance hanya tampil di konteks maintenance yang tergate sesi.
	const enabledCards = useMemo(
		() => (liveCsPage.cards || []).filter((i) => i.enabled !== false && (fromContext?.id === 'maintenance-admin' || i.id !== 'maintenance_guard_system')),
		[liveCsPage.cards, fromContext]
	);
	const enabledPillars = useMemo(() => (liveCsPage.pillars || []).filter((i) => i.enabled !== false), [liveCsPage.pillars]);
	const securityCategories = useMemo(
		() => ['Semua', ...new Set(enabledCards.map((c) => c.category).filter(Boolean))],
		[enabledCards]
	);

	useEffect(() => {
		if (!fromContext) {
			if (!isGatedCandidate) window.scrollTo(0, 0);
			return undefined;
		}
		const timer = setTimeout(() => {
			const firstId = fromContext.securityCardIds.find((id) => document.getElementById(`livecs-card-${id}`));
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
				setContextIntro(payload.securityIntro || '');
				setContextLoginPath(payload.loginPath || '');
				setContextUnlocked(true);
				setTimeout(() => {
					const firstId = rawFromContext.securityCardIds.find((id) => document.getElementById(`livecs-card-${id}`));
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
		if (!actionFeedback) return undefined;
		const timer = setTimeout(() => setActionFeedback(null), 5000);
		return () => clearTimeout(timer);
	}, [actionFeedback]);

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

	const executePurgeChatOnly = useCallback(() => {
		try {
			const keysToRemove = [];
			for (let i = 0; i < localStorage.length; i++) {
				const key = localStorage.key(i);
				if (!key) continue;
				const lower = key.toLowerCase();
				if (lower === 'saipul_settings') continue;
				const isChatMemoryKey =
					CHAT_MEMORY_EXACT_KEYS.has(lower) ||
					lower.startsWith('saipul_chat_') ||
					lower.includes('chat_history') ||
					lower.startsWith('ai_');
				if (isChatMemoryKey) {
					keysToRemove.push(key);
				}
			}
			keysToRemove.forEach((k) => localStorage.removeItem(k));
			window.dispatchEvent(new Event('storage'));
			window.dispatchEvent(new CustomEvent('saipul_chat_cleared'));
			setStorageRefreshKey((k) => k + 1);
			setPendingAction(null);
			setActionFeedback({
				type: 'success',
				message:
					keysToRemove.length > 0
						? `Berhasil membersihkan ${keysToRemove.length} entri riwayat & memori SaipulAI. Pengaturan & sesi login tetap tersimpan.`
						: 'Memori chat sudah bersih. Pengaturan & sesi login tetap tersimpan.'
			});
		} catch {
			setPendingAction(null);
			setActionFeedback({
				type: 'error',
				message: 'Gagal membersihkan cache chat dari penyimpanan browser.'
			});
		}
	}, []);

	const executePurgeAllData = useCallback(() => {
		try {
			localStorage.clear();
			sessionStorage.clear();
			window.dispatchEvent(new Event('storage'));
			window.dispatchEvent(new CustomEvent('saipul_chat_cleared'));
			setStorageRefreshKey((k) => k + 1);
			setPendingAction(null);
			setActionFeedback({
				type: 'success',
				message: 'Seluruh data lokal berhasil dihapus. Memuat ulang halaman...'
			});
			setTimeout(() => {
				window.location.reload();
			}, 700);
		} catch {
			setPendingAction(null);
			setActionFeedback({
				type: 'error',
				message: 'Gagal menghapus data lokal. Silakan bersihkan cache browser secara manual.'
			});
		}
	}, []);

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
				keywords="Keamanan, Security, Proteksi Data, Syaiful Mukmin"
				canonicalPath="/live-cs/security"
			/>
			{/* Breadcrumb & Top Bar */}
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
					<span className="text-indigo-300 font-medium truncate">{pageTexts.breadcrumbCurrent}</span>
				</div>

				<div className="flex items-center gap-2">
					<a
						href="#security-tools"
						className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-cyan-300 hover:bg-white/[0.08] transition-colors"
					>
						<Settings size={12} />
						<span>{pageTexts.mobileControlsLabel}</span>
					</a>
					<Link
						to={`/live-cs/privacy${contextQuery}`}
						className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/20 transition-colors"
					>
						<span>{pageTexts.linkPrivacyLabel}</span>
						<ArrowRight size={12} />
					</Link>
				</div>
			</nav>

			{fromContext && (
				<div className="mb-8 bg-gradient-to-r from-indigo-500/10 via-blue-500/5 to-indigo-500/10 border border-indigo-500/30 rounded-2xl p-4 sm:px-5 sm:py-4 flex items-start gap-3.5">
					<div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-400 shrink-0">
						<ShieldCheck size={18} />
					</div>
					<div className="text-xs sm:text-[13px] text-indigo-100/85 leading-relaxed">
						<p className="font-bold text-indigo-300 uppercase tracking-wider">
							{fromContext.label} — Anda datang dari halaman {fromAction === 'register' ? 'pendaftaran' : fromAction === 'reset' ? 'atur ulang kata sandi' : 'login'}
						</p>
						<p className="mt-1.5">{contextIntro || fromContext.securityIntro}</p>
						<p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
							<Link to={isGatedCandidate ? contextLoginPath || '/' : getLiveCsContextBackPath(fromContext, fromAction)} className="inline-flex items-center gap-1 font-semibold text-indigo-200 decoration-indigo-500/40 hover:text-white underline underline-offset-2">
								Kembali ke {fromAction === 'register' ? 'pendaftaran' : 'login'} {fromContext.label}
								<ArrowRight size={12} />
							</Link>
							<button type="button" onClick={() => setActiveCategory('Semua')} className="font-semibold text-indigo-200 decoration-indigo-500/40 hover:text-white underline underline-offset-2 cursor-pointer">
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
						<div className="absolute inset-0 bg-indigo-500/25 blur-2xl rounded-full" />
						<div className="relative bg-gradient-to-br from-indigo-600 to-fuchsia-500 p-3.5 sm:p-4 rounded-2xl shadow-xl shadow-indigo-500/15 border border-white/10">
							<ShieldCheck color="white" size={30} strokeWidth={2.3} />
						</div>
					</div>
					<div>
						<div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-gray-300 mb-2.5">
							<span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
							<span>{enabledCards.length} Lapisan Kontrol Keamanan</span>
						</div>
						<h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white uppercase">
							Security{' '}
							<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-cyan-400 to-fuchsia-400">
								Framework
							</span>
						</h1>
						<p className="mt-2 text-gray-400 max-w-2xl text-sm sm:text-base font-light italic leading-relaxed">
							&ldquo;{pageTexts.heroQuote}&rdquo;
						</p>
					</div>
				</div>
			</header>

			{/* Prominent Security Alert Banner (Visible immediately on both Mobile & Desktop) */}
			<div className="mb-8 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 border border-amber-500/25 rounded-2xl p-4 sm:px-5 sm:py-4 flex items-start sm:items-center gap-3.5">
				<div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-400 shrink-0">
					<AlertCircle size={18} />
				</div>
				<div className="text-xs sm:text-[13px] text-amber-100/85 leading-relaxed">
					<span className="font-bold text-amber-300 uppercase tracking-wider mr-2">{pageTexts.alertTitle}</span>
					{pageTexts.alertText}
				</div>
			</div>

			{/* Responsive Grid Layout:
			    - Mobile (< lg): 1) Health Check -> 2) Cards & Filters -> 3) Actions & Tools -> 4) Summary Pillars
			    - Desktop (lg+): Row 1 [Health Check (5) | Actions & Tools (7)], Row 2 [Full-width Cards (12)], Row 3 [4 Summary Pillars (12)] */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
				{/* 1. Security Health Check */}
				<section className="order-1 lg:col-span-5">
					<SecurityHealthWidget refreshKey={storageRefreshKey} title={pageTexts.statusTitle} />
				</section>

				{/* 2. Configuration, Quick Actions & Local Data Controls */}
				<aside
					id="security-tools"
					className="order-3 lg:order-2 lg:col-span-7 bg-white/[0.025] border border-white/[0.07] p-5 sm:p-6 rounded-2xl flex flex-col justify-between scroll-mt-24"
				>
					<div>
						<div className="flex flex-wrap items-center justify-between gap-2 mb-4">
							<h2 className="text-sm font-semibold text-white/95 flex items-center gap-2">
								<Settings size={16} className="text-indigo-400 shrink-0" />
								<span>{pageTexts.controlsTitle}</span>
							</h2>
							<span className="text-[10px] font-mono uppercase tracking-wider text-gray-500">
								Privacy by Design
							</span>
						</div>

						<div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
							{/* Sub-column A: Navigation Links */}
							<div className="space-y-2">
								<SettingsLink
									to={`/live-cs/privacy${contextQuery}`}
									label={pageTexts.linkPrivacyLabel}
									subtitle={pageTexts.linkPrivacySubtitle}
								/>
								{user ? (
									<SettingsLink
										to="/profile"
										label={pageTexts.linkAccountLabel}
										subtitle={pageTexts.linkAccountSubtitle}
									/>
								) : (
									<SettingsLink
										to="/help/docs/ai"
										label={pageTexts.linkDocsLabel}
										subtitle={pageTexts.linkDocsSubtitle}
									/>
								)}
								<SettingsLink
									to="/help/chatbot/settings/privacy"
									label={pageTexts.linkAiPrivacyLabel}
									subtitle={pageTexts.linkAiPrivacySubtitle}
								/>
								<SettingsLink
									to="/help/chatbot/settings"
									label={pageTexts.linkGlobalLabel}
									subtitle={pageTexts.linkGlobalSubtitle}
								/>
								<SettingsLink
									to="/contact"
									label={pageTexts.linkContactLabel}
									subtitle={pageTexts.linkContactSubtitle}
								/>
							</div>

							{/* Sub-column B: Data Purge Actions & Security Disclosure */}
							<div className="flex flex-col justify-between gap-4">
								<div className="space-y-2.5">
									<button
										type="button"
										onClick={() => setPendingAction((prev) => (prev === 'chat' ? null : 'chat'))}
										className="w-full flex items-center justify-between gap-3 p-3 px-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/15 transition-all text-left cursor-pointer group"
									>
										<div className="min-w-0">
											<div className="text-xs font-semibold text-amber-300">
												{pageTexts.purgeChatLabel}
											</div>
											<div className="text-[11px] text-gray-400">
												{pageTexts.purgeChatDesc}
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
												{pageTexts.purgeAllLabel}
											</div>
											<div className="text-[11px] text-gray-400">
												{pageTexts.purgeAllDesc}
											</div>
										</div>
										<Trash2 size={14} className="text-rose-400 shrink-0" />
									</button>

									{/* Inline Confirmation Prompt */}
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
														{pendingAction === 'chat'
															? pageTexts.purgeChatConfirm
															: pageTexts.purgeAllConfirm}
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
																pendingAction === 'chat'
																	? executePurgeChatOnly
																	: executePurgeAllData
															}
															className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
																pendingAction === 'all'
																	? 'bg-rose-500 hover:bg-rose-400 text-white'
																	: 'bg-amber-500 hover:bg-amber-400 text-slate-950'
															}`}
														>
															{pendingAction === 'chat' ? 'Ya, Hapus Chat' : 'Ya, Hapus Semua'}
														</button>
													</div>
												</div>
											</motion.div>
										)}
									</AnimatePresence>

									{/* Non-blocking Action Feedback */}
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

								{/* Security Disclosure */}
								<div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.05]">
									<div className="flex items-center gap-2 mb-1.5">
										<Mail size={13} className="text-emerald-400 shrink-0" />
										<span className="text-[11px] font-bold text-white/80 uppercase tracking-wider">
											{pageTexts.disclosureTitle}
										</span>
									</div>
									<p className="text-[11px] text-gray-400 leading-relaxed">
										{pageTexts.disclosureBody}{' '}
										<a
											href={`mailto:${pageTexts.contactEmail}?subject=${encodeURIComponent(pageTexts.securitySubject)}`}
											className="text-indigo-400 hover:text-indigo-300 hover:underline font-medium break-all"
										>
											{pageTexts.contactEmail}
										</a>
										.
									</p>
								</div>
							</div>
						</div>
					</div>
				</aside>

				{/* 3. Main Security Framework Cards + Category Filter */}
				<section className="order-2 lg:order-3 lg:col-span-12 pt-2">
					<div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
						<div>
							<h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
								{pageTexts.cardsTitle}
							</h2>
							<p className="text-xs sm:text-sm text-gray-400 mt-0.5">
								Menampilkan {filteredCards.length} dari {enabledCards.length} kontrol keamanan aktif
							</p>
						</div>
					</div>

					{/* Wrapped Filter Tabs (clean on both Mobile & Desktop, no clipped tabs or scrollbar artifacts) */}
					<div
						role="group"
						aria-label="Filter kategori keamanan"
						className="flex flex-wrap items-center gap-2 mb-6"
					>
						{securityCategories.map((cat) => {
							const isActive = activeCategory === cat;
							return (
								<button
									key={cat}
									type="button"
									aria-pressed={isActive}
									onClick={() => setActiveCategory(cat)}
									className={`inline-flex items-center gap-1.5 text-xs px-3.5 py-2 rounded-xl font-medium transition-all cursor-pointer ${
										isActive
											? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/50 shadow-[0_0_15px_rgba(99,102,241,0.18)]'
											: 'bg-white/[0.03] text-gray-400 border border-white/[0.07] hover:bg-white/[0.06] hover:text-white'
									}`}
								>
									<span>{cat}</span>
									<span
										className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
											isActive
												? 'bg-indigo-500/30 text-indigo-100'
												: 'bg-white/[0.05] text-gray-500'
										}`}
									>
										{categoryCounts[cat] || 0}
									</span>
								</button>
							);
						})}
					</div>

					{/* Filtered Security Cards Grid */}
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
								<SectionCard
									key={card.id}
									icon={card.icon}
									title={card.title}
									category={card.category}
									accent={card.accent}
									id={`livecs-card-${card.id}`}
									highlighted={(fromContext?.securityCardIds || []).includes(card.id)}
									highlightLabel={fromContext ? `Relevan untuk ${fromContext.label}` : undefined}
								>
									{card.desc}
								</SectionCard>
							))}
						</motion.div>
					</AnimatePresence>
				</section>

				{/* 4. Bottom Summary Pillars */}
				<section className="order-4 lg:col-span-12 border-t border-white/[0.07] pt-8 sm:pt-10 mt-2">
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
						{enabledPillars.map((item) => (
							<div
								key={item.title}
								className="group p-4 sm:p-5 rounded-2xl bg-white/[0.02] border border-white/[0.05] hover:border-indigo-500/25 transition-colors flex flex-col gap-2"
							>
								<div className="flex items-center gap-2">
									<div className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.05] shrink-0">
										<LiveCsIcon name={item.icon} size={16} className={item.iconClass} />
									</div>
									<h3 className="text-xs font-bold text-white/85 group-hover:text-indigo-300 transition-colors uppercase tracking-wider">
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

				<footer className="order-5 lg:col-span-12 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono text-gray-500">
					<span>{pageTexts.footerNote}</span>
					<span>{pageTexts.updatedLabel}</span>
				</footer>
			</div>
		</motion.div>
	);
}
