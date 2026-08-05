import { useState, useEffect } from "react";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

export interface ServerStatus {
  online: boolean;
  players: {
    online: number;
    max: number;
  } | null;
  loading: boolean;
  error: boolean;
}

const POLL_INTERVAL = 60_000;

export function useServerStatus(): ServerStatus {
  const { serverIp } = useServerSettings();
  const [status, setStatus] = useState<ServerStatus>({
    online: false,
    players: null,
    loading: true,
    error: false,
  });

  useEffect(() => {
    if (!serverIp) return;
    let cancelled = false;

    async function fetchStatus() {
      try {
        const res = await fetch(
          `https://api.mcsrvstat.us/3/${serverIp}`,
          { signal: AbortSignal.timeout(8000) }
        );
        if (!res.ok) throw new Error("bad response");
        const data = await res.json();
        if (cancelled) return;
        setStatus({
          online: data.online === true,
          players: data.online
            ? { online: data.players?.online ?? 0, max: data.players?.max ?? 0 }
            : null,
          loading: false,
          error: false,
        });
      } catch {
        if (cancelled) return;
        setStatus((prev) => ({ ...prev, loading: false, error: true }));
      }
    }

    fetchStatus();
    const interval = setInterval(fetchStatus, POLL_INTERVAL);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [serverIp]);

  return status;
}
