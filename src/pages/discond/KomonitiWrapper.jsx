import { lazy, Suspense } from "react";
import { AuthProvider } from "./contexts/AuthContext";
import { ChatProvider } from "./contexts/ChatContext";

const Discond = lazy(() => import("./Komoniti"));

export default function KomonitiWrapper() {
  return (
    <AuthProvider>
      <ChatProvider>
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-[var(--color-gray-900)]">
              <div className="w-10 h-10 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
            </div>
          }
        >
          <Discond />
        </Suspense>
      </ChatProvider>
    </AuthProvider>
  );
}
