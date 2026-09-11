import React, { useState } from "react";

const AVATAR_COLORS = [
  "from-violet-500 to-indigo-600",
  "from-blue-500 to-cyan-600",
  "from-emerald-500 to-green-600",
  "from-purple-500 to-violet-600",
  "from-amber-500 to-yellow-500",
  "from-pink-500 to-rose-600",
  "from-cyan-500 to-teal-600",
];

function getColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

interface MinecraftAvatarProps {
  username: string;
  avatarUrl?: string | null;
  size?: number;
  className?: string;
  showFallbackBadge?: boolean;
}

export function MinecraftAvatar({
  username,
  avatarUrl,
  size = 36,
  className = "",
  showFallbackBadge = true,
}: MinecraftAvatarProps) {
  const cleanUser = (username || "Player").trim();
  
  // Array of avatar skin sources to attempt in order
  const sources: string[] = [];
  
  // 1. Custom URL or uploaded image data URL if present
  if (avatarUrl && avatarUrl.trim()) {
    sources.push(avatarUrl.trim());
  }
  
  // 2. Primary Mojang head
  sources.push(`https://mc-heads.net/avatar/${encodeURIComponent(cleanUser)}/${size * 2}`);
  
  // 3. Ely.by (cracked/non-premium skin network)
  sources.push(`https://skins.ely.by/usernames/${encodeURIComponent(cleanUser)}/avatar`);
  
  // 4. Minotar avatar service
  sources.push(`https://minotar.net/avatar/${encodeURIComponent(cleanUser)}/${size * 2}`);
  
  // 5. Crafthead fallback
  sources.push(`https://crafthead.net/avatar/${encodeURIComponent(cleanUser)}/${size * 2}`);

  const [srcIndex, setSrcIndex] = useState(0);
  const [status, setStatus] = useState<"loading" | "ok" | "fallback">("loading");

  const tryNext = () => {
    if (srcIndex + 1 < sources.length) {
      setSrcIndex(i => i + 1);
    } else if (showFallbackBadge) {
      setStatus("fallback");
    }
  };

  if (status === "fallback") {
    const color = getColor(cleanUser);
    return (
      <div
        className={`flex items-center justify-center rounded-lg bg-gradient-to-br ${color} font-display font-black text-white shrink-0 shadow-sm ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(10, size * 0.45) }}
      >
        {cleanUser[0]?.toUpperCase() || "?"}
      </div>
    );
  }

  return (
    <img
      src={sources[srcIndex]}
      alt={`${cleanUser}'s avatar`}
      width={size}
      height={size}
      onLoad={() => setStatus("ok")}
      onError={tryNext}
      className={`rounded-lg object-cover border border-white/15 shrink-0 bg-background/50 ${className}`}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  );
}
