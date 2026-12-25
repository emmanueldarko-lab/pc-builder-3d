import { create } from "zustand";
import { api, setToken, getToken } from "../lib/api";
import type { User } from "../types";

interface AuthState {
  user: User | null;
  ready: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  setUser: (user: User | null) => void;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  ready: false,
  init: async () => {
    if (!getToken()) {
      set({ ready: true, user: null });
      return;
    }
    try {
      const res = await api<{ user: User }>("/auth/me");
      set({ user: res.user, ready: true });
    } catch {
      setToken(null);
      set({ user: null, ready: true });
    }
  },
  login: async (email, password) => {
    const res = await api<{ token: string; user: User }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    setToken(res.token);
    set({ user: res.user });
  },
  register: async (name, email, password) => {
    const res = await api<{ token: string; user: User }>("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
    setToken(res.token);
    set({ user: res.user });
  },
  logout: () => {
    api("/auth/logout", { method: "POST" }).catch(() => undefined);
    setToken(null);
    set({ user: null });
  },
  setUser: (user) => set({ user }),
}));
