import { Navigate, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { useMaintenance } from "../context/useMaintenance";
import { useAuth } from "../context/useAuth";

const ADMIN_ROLES = new Set(["ADMIN", "SUPER_ADMIN"]);

export default function LaunchGuard({ children }) {
  const { config } = useMaintenance();
  const { user } = useAuth();
  const dbLaunch = config?.launchGuardConfig;
  const envDate = import.meta.env.VITE_LAUNCH_DATE;

  const targetDateString = dbLaunch?.enabled && dbLaunch?.launchDate ? dbLaunch.launchDate : envDate;

  const launchDate = useMemo(() => {
    if (!targetDateString) return null;
    const d = new Date(targetDateString);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [targetDateString]);

  const [isReady, setIsReady] = useState(false);
  const [isLaunched, setIsLaunched] = useState(true);
  const location = useLocation();

  const isAdmin = Boolean(user && ADMIN_ROLES.has(String(user.role || "").toUpperCase()));
  const canBypass = Boolean(dbLaunch?.enabled && dbLaunch?.allowBypassForAdmin !== false && isAdmin);

  useEffect(() => {
    const checkTime = () => {
      if (canBypass) {
        setIsLaunched(true);
        setIsReady(true);
        return;
      }

      if (dbLaunch?.enabled && !launchDate) {
        setIsLaunched(false);
        setIsReady(true);
        return;
      }

      if (!launchDate) {
        setIsLaunched(true);
        setIsReady(true);
        return;
      }

      const now = new Date();
      const diff = now - launchDate;

      const daysPassed = diff / (1000 * 60 * 60 * 24);
      if (!dbLaunch?.enabled && daysPassed > 30) {
        setIsLaunched(true);
        setIsReady(true);
        return;
      }

      if (now.getTime() >= launchDate.getTime() - 3000) {
        setIsLaunched(true);
      } else {
        setIsLaunched(false);
      }

      setIsReady(true);
    };

    checkTime();
    const interval = setInterval(checkTime, 1000);
    return () => clearInterval(interval);
  }, [launchDate, dbLaunch?.enabled, canBypass]);

  if (!isReady) return null;

  if (!isLaunched && location.pathname !== "/launching") {
    return <Navigate to="/launching" replace />;
  }

  if (isLaunched && location.pathname === "/launching") {
    return <Navigate to="/" replace />;
  }

  return children;
}
