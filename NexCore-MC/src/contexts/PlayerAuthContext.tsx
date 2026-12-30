import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";

interface PlayerUser {
  id?: number;
  username: string;
  minecraftUsername: string;
  email?: string | null;
  role: string;
  token?: string;
}

interface PlayerAuthContextType {
  player: PlayerUser | null;
  login: (usernameOrEmail: string, password: string, turnstile?: string) => Promise<void>;
  register: (username: string, password: string, minecraftUsername: string, email: string, code: string) => Promise<void>;
  sendRegisterCode: (email: string, username?: string, turnstile?: string) => Promise<void>;
  sendForgotPasswordCode: (emailOrUsername: string, turnstile?: string) => Promise<{ email: string }>;
  resetPasswordWithCode: (email: string, code: string, newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (data: { username?: string; minecraftUsername?: string; email?: string; code?: string }) => Promise<void>;
  changePassword: (args: { via: "current" | "code"; currentPassword?: string; email?: string; code?: string; newPassword: string }) => Promise<void>;
  sendAccountCode: (turnstile?: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const PlayerAuthContext = createContext<PlayerAuthContextType | null>(null);

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STAFF_ROLES = [
  "admin", "apex", "administrator", "supervisor",
  "associate", "apprentice", "tier test coordinator", "tier test manager",
  "developer", "developer+", "builder", "owner", "co-owner", "staff"
];

async function maybeClaimAdminToken(role: string) {
  const roles = String(role || "").split(",").map(r => r.trim().toLowerCase());
  if (!roles.some(r => STAFF_ROLES.includes(r))) return;
  try {
    const r = await fetch(`${BASE}/api/players/claim-admin`, {
      method: "POST",
      credentials: "same-origin",
    });
    if (r.ok) {
      window.dispatchEvent(new Event("storage"));
    }
  } catch {}
}

export function PlayerAuthProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<PlayerUser | null>(() => {
    try {
      const stored = localStorage.getItem("server_player");
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      // Strip any legacy token previously cached in localStorage
      if (parsed && typeof parsed === "object" && "token" in parsed) {
        delete parsed.token;
        localStorage.setItem("server_player", JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(false);

  const persist = (user: PlayerUser) => {
    const safeUser: PlayerUser = {
      id: user.id,
      username: user.username,
      minecraftUsername: user.minecraftUsername,
      email: user.email ?? null,
      role: user.role,
    };
    setPlayer(safeUser);
    localStorage.setItem("server_player", JSON.stringify(safeUser));
    localStorage.removeItem("admin_token");
    return safeUser;
  };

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
      persist({
        id: data.id,
        username: data.username,
        minecraftUsername: data.minecraftUsername,
        email: data.email ?? null,
        role: data.role ?? "player",
      });
      await maybeClaimAdminToken(data.role ?? "player");
      localStorage.removeItem("admin_token");
      window.dispatchEvent(new Event("storage"));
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
      persist({
        id: data.id,
        username: data.username,
        minecraftUsername: data.minecraftUsername,
        email: data.email ?? null,
        role: data.role ?? "player",
      });
      await maybeClaimAdminToken(data.role ?? "player");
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

  const sendForgotPasswordCode = useCallback(async (emailOrUsername: string, turnstile?: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailOrUsername, turnstile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reset code");
      return { email: data.email || emailOrUsername };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const resetPasswordWithCode = useCallback(async (email: string, code: string, newPassword: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/reset-password-with-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset password");
      persist({
        id: data.id,
        username: data.username,
        minecraftUsername: data.minecraftUsername,
        email: data.email ?? null,
        role: data.role ?? "player",
      });
      await maybeClaimAdminToken(data.role ?? "player");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    fetch(`${BASE}/api/players/logout`, { method: "POST", credentials: "same-origin" }).catch(() => {});
    setPlayer(null);
    localStorage.removeItem("server_player");
    localStorage.removeItem("admin_token");
    window.dispatchEvent(new Event("storage"));
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await fetch(`${BASE}/api/players/me`, {
        credentials: "same-origin",
      });
      if (res.status === 401) {
        if (player) logout();
        return;
      }
      if (!res.ok) return;
      const d = await res.json();
      const updatedRole = d.role ?? "player";
      persist({ id: d.id, username: d.username, minecraftUsername: d.minecraftUsername, email: d.email ?? null, role: updatedRole });
      const hasStaffRole = String(updatedRole).split(",").map(r => r.trim().toLowerCase()).some(r => STAFF_ROLES.includes(r));
      if (hasStaffRole) {
        await maybeClaimAdminToken(updatedRole);
      } else {
        localStorage.removeItem("admin_token");
        window.dispatchEvent(new Event("storage"));
      }
    } catch {}
  }, [player, logout]);

  useEffect(() => {
    if (player) {
      refreshProfile();
    }
  }, []);

  const updateProfile = useCallback(async (data: { username?: string; minecraftUsername?: string; email?: string; code?: string }) => {
    if (!player) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/me`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Update failed");
      persist({ id: d.id ?? player.id, username: d.username, minecraftUsername: d.minecraftUsername, email: d.email ?? null, role: d.role ?? "player" });
    } finally {
      setIsLoading(false);
    }
  }, [player, logout]);

  const changePassword = useCallback(async (args: { via: "current" | "code"; currentPassword?: string; email?: string; code?: string; newPassword: string }) => {
    if (!player) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/change-password`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
      });
      if (res.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Password change failed");
    } finally {
      setIsLoading(false);
    }
  }, [player, logout]);

  const sendAccountCode = useCallback(async (turnstile?: string) => {
    if (!player) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/send-code`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "reset", turnstile }),
      });
      if (res.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to send the code");
    } finally {
      setIsLoading(false);
    }
  }, [player, logout]);

  const deleteAccount = useCallback(async () => {
    if (!player) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/me`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (res.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Failed to delete account");
      localStorage.removeItem("server_player");
      localStorage.removeItem("admin_token");
      setPlayer(null);
      window.dispatchEvent(new Event("storage"));
    } finally {
      setIsLoading(false);
    }
  }, [player, logout]);

  return (
    <PlayerAuthContext.Provider value={{ player, login, register, sendRegisterCode, sendForgotPasswordCode, resetPasswordWithCode, refreshProfile, updateProfile, changePassword, sendAccountCode, deleteAccount, logout, isLoading }}>
      {children}
    </PlayerAuthContext.Provider>
  );
}

export function usePlayerAuth() {
  const ctx = useContext(PlayerAuthContext);
  if (!ctx) throw new Error("usePlayerAuth must be used inside PlayerAuthProvider");
  return ctx;
}
