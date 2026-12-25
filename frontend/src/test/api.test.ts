import { describe, expect, it, vi } from "vitest";
import { ApiError, api, formatDuration, formatMoney, getToken, setToken } from "../lib/api";

describe("formatting helpers", () => {
  it("formats money with a dollar sign and two decimals", () => {
    expect(formatMoney(129.5)).toBe("$129.50");
    expect(formatMoney(0)).toBe("$0.00");
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney(undefined)).toBe("—");
  });

  it("formats durations as m:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(59)).toBe("0:59");
    expect(formatDuration(60)).toBe("1:00");
    expect(formatDuration(125)).toBe("2:05");
    expect(formatDuration(-5)).toBe("0:00");
  });
});

describe("token storage", () => {
  it("stores and clears the access token", () => {
    setToken("abc123");
    expect(getToken()).toBe("abc123");
    setToken(null);
    expect(getToken()).toBeNull();
  });
});

describe("api client", () => {
  it("adds the bearer token and JSON content type", async () => {
    setToken("token-1");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await api<{ ok: boolean }>("/health", { method: "POST", body: JSON.stringify({ a: 1 }) });
    expect(res.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/api/health");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token-1");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("throws a descriptive ApiError with the server detail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Invalid credentials." }), { status: 401 })));
    await expect(api("/auth/login", { method: "POST", body: "{}" })).rejects.toMatchObject({ status: 401, message: "Invalid credentials." });
  });

  it("clears the token when a protected endpoint returns 401", async () => {
    setToken("expired");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Not authenticated." }), { status: 401 })));
    await expect(api("/builds")).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
  });

  it("reports a friendly network error when fetch fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api("/hardware")).rejects.toMatchObject({ status: 0 });
    await expect(api("/hardware")).rejects.toThrow(/Network error/);
  });
});
