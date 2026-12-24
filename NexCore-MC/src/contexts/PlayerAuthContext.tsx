import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";

interface PlayerUser {
  id?: number;
  username: string;
  minecraftUsername: string;
  email?: string | null;
  role: string;
  token: string;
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

async function maybeClaimAdminToken(playerToken: string, role: string) {
  const roles = String(role || "").split(",").map(r => r.trim().toLowerCase());
  if (!roles.some(r => STAFF_ROLES.includes(r))) return;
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

  const persist = (user: PlayerUser) => {
    setPlayer(user);
    localStorage.setItem("server_player", JSON.stringify(user));
    return user;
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
        token: data.token,
      });
      await maybeClaimAdminToken(data.token, data.role ?? "player");
      // Revoke any existing admin_token if the player no longer has a staff role
      const roles = String(data.role ?? "").split(",").map((r: string) => r.trim().toLowerCase());
      if (!roles.some((r: string) => STAFF_ROLES.includes(r))) {
        localStorage.removeItem("admin_token");
        window.dispatchEvent(new Event("storage"));
      }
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
        token: data.token,
      });
      await maybeClaimAdminToken(data.token, data.role ?? "player");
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
        token: data.token,
      });
      await maybeClaimAdminToken(data.token, data.role ?? "player");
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

  const refreshProfile = useCallback(async () => {
    if (!player?.token) return;
    try {
      const res = await fetch(`${BASE}/api/players/me`, {
        headers: { Authorization: `Bearer ${player.token}` },
      });
      if (res.status === 401) {
        logout();
        return;
      }
      if (!res.ok) return;
      const d = await res.json();
      const updatedRole = d.role ?? "player";
      persist({ ...player, username: d.username, minecraftUsername: d.minecraftUsername, email: d.email ?? null, role: updatedRole });
      // Refresh or revoke admin token based on current role
      const hasStaffRole = String(updatedRole).split(",").map(r => r.trim().toLowerCase()).some(r => STAFF_ROLES.includes(r));
      if (hasStaffRole) {
        await maybeClaimAdminToken(player.token, updatedRole);
      } else {
        localStorage.removeItem("admin_token");
        window.dispatchEvent(new Event("storage"));
      }
    } catch {}
  }, [player, logout]);

  useEffect(() => {
    if (player?.token) {
      refreshProfile();
    }
  }, []);

  const updateProfile = useCallback(async (data: { username?: string; minecraftUsername?: string; email?: string; code?: string }) => {
    if (!player?.token) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${player.token}` },
        body: JSON.stringify(data),
      });
      if (res.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Update failed");
      persist({ ...player, id: d.id ?? player.id, username: d.username, minecraftUsername: d.minecraftUsername, email: d.email ?? null, role: d.role ?? "player", token: d.token });
    } finally {
      setIsLoading(false);
    }
  }, [player, logout]);

  const changePassword = useCallback(async (args: { via: "current" | "code"; currentPassword?: string; email?: string; code?: string; newPassword: string }) => {
    if (!player?.token) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${player.token}` },
        body: JSON.stringify(args),
      });
      if (res.status === 401) {
        logout();
        throw new Error("Session expired. Please log in again.");
      }
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Password change failed");
      if (d?.token) {
        const updated = { ...player, token: d.token };
        setPlayer(updated);
        localStorage.setItem("server_player", JSON.stringify(updated));
      }
    } finally {
      setIsLoading(false);
    }
  }, [player, logout]);

  const sendAccountCode = useCallback(async (turnstile?: string) => {
    if (!player?.token) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/send-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${player.token}` },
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
    if (!player?.token) throw new Error("Not signed in");
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE}/api/players/me`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${player.token}` },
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
