import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

interface PlayerUser {
  id?: number;
  username: string;
  minecraftUsername: string;
  role: string;
  token: string;
}

interface PlayerAuthContextType {
  player: PlayerUser | null;
  login: (usernameOrEmail: string, password: string, turnstile?: string) => Promise<void>;
  register: (username: string, password: string, minecraftUsername: string, email: string, code: string) => Promise<void>;
  sendRegisterCode: (email: string, username?: string, turnstile?: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const PlayerAuthContext = createContext<PlayerAuthContextType | null>(null);

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function maybeClaimAdminToken(playerToken: string, role: string) {
  if (role !== "admin" && role !== "owner") return;
  try {
    const r = await fetch(`${BASE}/api/players/claim-admin`, {
      method: "POST",
      headers: { Authorization: `Bearer ${playerToken}` },
    });
    if (r.ok) {
      const d = await r.json();
      localStorage.setItem("admin_token", d.token);
      window.dispatchEvent(new Event("storage"));
    }
  } catch {}
}

export function PlayerAuthProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<PlayerUser | null>(() => {
    try {
      const stored = localStorage.getItem("server_player");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(false);

  const login = useCallback(async (usernameOrEmail: string, password: string, turnstile?: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameOrEmail, password, turnstile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      const user: PlayerUser = {
        username: data.username,
        minecraftUsername: data.minecraftUsername,
        role: data.role ?? "player",
        token: data.token,
      };
      setPlayer(user);
      localStorage.setItem("server_player", JSON.stringify(user));
      await maybeClaimAdminToken(data.token, user.role);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (username: string, password: string, minecraftUsername: string, email: string, code: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, minecraftUsername, email, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      const user: PlayerUser = {
        username: data.username,
        minecraftUsername: data.minecraftUsername,
        role: data.role ?? "player",
        token: data.token,
      };
      setPlayer(user);
      localStorage.setItem("server_player", JSON.stringify(user));
      await maybeClaimAdminToken(data.token, user.role);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const sendRegisterCode = useCallback(async (email: string, username?: string, turnstile?: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/send-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, turnstile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send the code");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setPlayer(null);
    localStorage.removeItem("server_player");
    localStorage.removeItem("admin_token");
    window.dispatchEvent(new Event("storage"));
  }, []);

  return (
    <PlayerAuthContext.Provider value={{ player, login, register, sendRegisterCode, logout, isLoading }}>
      {children}
    </PlayerAuthContext.Provider>
  );
}

export function usePlayerAuth() {
  const ctx = useContext(PlayerAuthContext);
  if (!ctx) throw new Error("usePlayerAuth must be used inside PlayerAuthProvider");
  return ctx;
}
