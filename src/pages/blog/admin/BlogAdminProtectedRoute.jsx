import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import SEO from '../../../components/SEO';
import { getAdminSession, logoutAdmin } from './services/blogAdminAuth';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';

const isDevMode = Boolean(import.meta.env?.DEV);
const ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);

/**
 * 🛡️ BlogAdminProtectedRoute
 * Memastikan hanya admin yang memiliki sesi valid yang bisa mengakses Blog Dashboard.
 * Di production wajib sesi Supabase Auth dengan role ADMIN/SUPER_ADMIN.
 */
export default function BlogAdminProtectedRoute({ children }) {
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [isAuth, setIsAuth] = useState(false);

  useEffect(() => {
    let mounted = true;
    const verify = async () => {
      const session = getAdminSession();
      if (!session) {
        if (mounted) {
          setIsAuth(false);
          setChecking(false);
        }
        return;
      }

      if (!isDevMode) {
        if (session.authMode !== 'supabase' || !isSupabaseConfigured || !supabase) {
          logoutAdmin();
          if (mounted) {
            setIsAuth(false);
            setChecking(false);
          }
          return;
        }
        try {
          const { data: authData } = await supabase.auth.getUser();
          const authUser = authData?.user;
          if (!authUser || authUser.id !== session.supabaseUserId) {
            logoutAdmin();
            if (mounted) {
              setIsAuth(false);
              setChecking(false);
            }
            return;
          }
          const { data: profileRow } = await supabase
            .from('users')
            .select('role, status')
            .eq('id', authUser.id)
            .maybeSingle();
          const metaRole = String(authUser.app_metadata?.role || '').toUpperCase();
          const effectiveRole = String(profileRow?.role || metaRole || 'USER').toUpperCase();
          const isBanned = ['nonaktif', 'banned'].includes(String(profileRow?.status || '').toLowerCase());
          if (!ADMIN_ROLES.has(effectiveRole) || isBanned) {
            logoutAdmin();
            if (mounted) {
              setIsAuth(false);
              setChecking(false);
            }
            return;
          }
        } catch {
          logoutAdmin();
          if (mounted) {
            setIsAuth(false);
            setChecking(false);
          }
          return;
        }
      }

      if (mounted) {
        setIsAuth(true);
        setChecking(false);
      }
    };

    verify();
    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-cyan-400">
        <SEO title="Akses Terbatas" noindex={true} />
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin"></div>
          <p className="text-sm tracking-wider font-mono text-gray-400">Memverifikasi Otorisasi Blog Admin...</p>
        </div>
      </div>
    );
  }

  if (!isAuth) {
    return <Navigate to="/blog-admin/login" state={{ from: location.pathname + location.search }} replace />;
  }

  return children;
}
