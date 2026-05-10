const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

const ACCESS_KEY = "iq_access_token";
const REFRESH_KEY = "iq_refresh_token";

/** Attempt a silent token refresh; returns the new access token or null. */
async function silentRefresh(): Promise<string | null> {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return null;
  try {
    const resp = await fetch(`${BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { accessToken: string; refreshToken: string };
    localStorage.setItem(ACCESS_KEY, data.accessToken);
    localStorage.setItem(REFRESH_KEY, data.refreshToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

/**
 * apiFetch — authenticated fetch wrapper.
 *
 * Automatically attaches the Bearer token from localStorage.
 * On 401, attempts a silent token refresh once before throwing.
 */
export async function apiFetch<T = unknown>(path: string, options?: RequestInit): Promise<T> {
  const accessToken = localStorage.getItem(ACCESS_KEY);

  const authHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (accessToken) authHeaders["Authorization"] = `Bearer ${accessToken}`;

  const resp = await fetch(`${BASE}/api${path}`, {
    headers: { ...authHeaders, ...(options?.headers ?? {}) },
    ...options,
  });

  // On 401: try silent refresh once
  if (resp.status === 401) {
    const newToken = await silentRefresh();
    if (newToken) {
      const retryResp = await fetch(`${BASE}/api${path}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${newToken}`,
          ...(options?.headers ?? {}),
        },
        ...options,
      });
      if (!retryResp.ok) {
        const err = await retryResp.json().catch(() => ({ error: retryResp.statusText }));
        throw new Error((err as { error?: string }).error ?? retryResp.statusText);
      }
      return retryResp.json() as Promise<T>;
    }
    // Refresh failed — clear tokens and redirect to login
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    window.location.href = "/login";
    throw new Error("Session expired");
  }

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ error: resp.statusText }));
    throw new Error((err as { error?: string }).error ?? resp.statusText);
  }
  return resp.json() as Promise<T>;
}
