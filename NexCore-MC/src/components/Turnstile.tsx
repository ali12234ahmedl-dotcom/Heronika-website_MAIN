import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => number;
      reset: (widgetId?: number) => void;
      remove: (widgetId: number) => void;
    };
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js";
let scriptPromise: Promise<boolean> | null = null;

function loadTurnstile(): Promise<boolean> {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve(true);
  if (!scriptPromise) {
    scriptPromise = new Promise<boolean>((resolve) => {
      const s = document.createElement("script");
      s.src = SCRIPT_URL;
      s.async = true;
      s.onload = () => resolve(!!window.turnstile);
      s.onerror = () => resolve(false);
      s.dataset.cfasync = "false";
      document.head.appendChild(s);
      setTimeout(() => resolve(!!window.turnstile), 10000);
    });
  }
  return scriptPromise;
}

export function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (token: string | null) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<number | null>(null);
  const cbRef = useRef(onToken);
  cbRef.current = onToken;
  const [status, setStatus] = useState<"loading" | "ready" | "failed" | "blocked">("loading");

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;
    let cancelled = false;
    setStatus("loading");
    loadTurnstile().then((loaded) => {
      if (cancelled) return;
      if (!loaded || !window.turnstile || !containerRef.current) {
        setStatus("blocked");
        return;
      }
      try {
        widgetRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: "dark",
          callback: (t: string) => {
            setStatus("ready");
            cbRef.current(t || null);
          },
          "expired-callback": () => cbRef.current(null),
          "error-callback": () => {
            setStatus("failed");
            cbRef.current(null);
          },
        });
      } catch {
        setStatus("failed");
      }
    });
    return () => {
      cancelled = true;
      if (widgetRef.current !== null && window.turnstile) {
        try { window.turnstile.remove(widgetRef.current); } catch {}
        widgetRef.current = null;
      }
    };
  }, [siteKey]);

  if (!siteKey) return null;
  return (
    <div className="space-y-2">
      <div className="flex justify-center">
        <div ref={containerRef} />
      </div>
      {status === "blocked" && (
        <p className="text-xs text-amber-400 text-center font-sans">
          Bot check couldn't load — your ad blocker or browser is blocking it. Disable it for heronika.com, or check the Turnstile domain settings.
        </p>
      )}
      {status === "failed" && (
        <p className="text-xs text-red-400 text-center font-sans">
          Bot check failed to load. The Turnstile domain allowlist in Cloudflare likely doesn't include this site.
        </p>
      )}
    </div>
  );
}