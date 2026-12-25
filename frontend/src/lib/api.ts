const API_BASE = (import.meta as any).env?.VITE_API_URL ?? "";

const TOKEN_KEY = "pcbuilder3d.token";

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string> | undefined) };
  if (options.body && !(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, "Network error: could not reach the server. Check that the backend is running and try again.");
  }
  let data: any = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const detail = data?.detail;
    const message = typeof detail === "string" ? detail : Array.isArray(detail) ? detail[0]?.msg || "Request failed." : `Request failed (${res.status}).`;
    if (res.status === 401 && !path.startsWith("/auth/login") && !path.startsWith("/auth/register")) {
      setToken(null);
    }
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export function apiUrl(path: string): string {
  return `${API_BASE}/api${path}`;
}

export async function downloadWithAuth(path: string, filename: string) {
  const token = getToken();
  const res = await fetch(apiUrl(path), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new ApiError(res.status, "Download failed.");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatMoney(v?: number | null): string {
  if (v === null || v === undefined) return "—";
  return `$${v.toFixed(2)}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export const SEVERITY_STYLES: Record<string, string> = {
  CRITICAL: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  HIGH: "border-orange-500/40 bg-orange-500/10 text-orange-300",
  MEDIUM: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  LOW: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  INFORMATIONAL: "border-slate-500/40 bg-slate-500/10 text-slate-300",
  WARNING: "border-amber-500/40 bg-amber-500/10 text-amber-300",
};

export const STATUS_STYLES: Record<string, string> = {
  COMPATIBLE: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  INCOMPATIBLE: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  WARNING: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  UNKNOWN: "border-slate-500/40 bg-slate-500/10 text-slate-300",
  PASS: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  WARN: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  FAIL: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  SUCCESS: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  SUCCESS_WITH_WARNINGS: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  FAILED: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  BOOTED: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  NO_BOOTABLE_DEVICE: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  BLOCKED_BY_POST_FAILURE: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  OPEN: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  RESOLVED: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
};
