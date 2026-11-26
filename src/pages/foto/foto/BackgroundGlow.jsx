import { memo } from "react";

function BackgroundGlow() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none"
      style={{
        contain: "strict",
        backgroundImage: [
          "radial-gradient(600px circle at 10% 10%, rgba(6, 182, 212, 0.16), transparent 65%)",
          "radial-gradient(560px circle at 90% 85%, rgba(168, 85, 247, 0.16), transparent 65%)",
          "radial-gradient(640px circle at 50% 50%, rgba(59, 130, 246, 0.11), transparent 70%)",
          "radial-gradient(360px circle at 75% 25%, rgba(34, 197, 94, 0.10), transparent 70%)",
          "radial-gradient(380px circle at 25% 75%, rgba(236, 72, 153, 0.10), transparent 70%)",
        ].join(", "),
      }}
    >
      {/* Subtle Grid Pattern Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.03)_1px,transparent_1px)] bg-[size:50px_50px] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_50%,black,transparent)]" />
    </div>
  );
}

export default memo(BackgroundGlow);
