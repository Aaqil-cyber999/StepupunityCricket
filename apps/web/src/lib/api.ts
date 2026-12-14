// ---------------------------------------------------------------------------
// Tiny typed client for the admin API.
//
// Development uses Vite's same-origin /api proxy; production is served from
// the same host as the API (see docs/decisions.md). Keeping the base relative
// means the httpOnly session cookie is sent without cross-site cookie rules.
// ---------------------------------------------------------------------------

import { ApiError } from "./apiError";
import { demoFetch } from "./demo";
import { IS_STATIC_DEMO } from "./env";

export { ApiError } from "./apiError";

const API_BASE = import.meta.env.DEV
  ? "/api/v1"
  : (import.meta.env.VITE_API_BASE_URL || "/api/v1");

const AUTH_TOKEN_STORAGE_KEY = "stepup-admin-token";
let csrfToken: string | null = null;
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

export function getAuthToken(): string | null {
  if (authToken) return authToken;
  if (typeof window === "undefined") return null;
  try {
    authToken = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return authToken;
  } catch {
    return null;
  }
}

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

/** The token for the double-submit header, or null before sign-in. */
export function getCsrfToken(): string | null {
  return csrfToken ?? readCookie("su_csrf");
}

/** Absolute (same-origin relative) URL for a path under the API base. */
export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const value = part.trim();
    if (value.startsWith(prefix)) {
      return decodeURIComponent(value.slice(prefix.length));
    }
  }
  return null;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = (options.method ?? (options.body ? "POST" : "GET")).toUpperCase();

  if (IS_STATIC_DEMO) {
    return demoFetch<T>(path, method);
  }

  const headers = new Headers(options.headers);

  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const bearerToken = getAuthToken();
  if (bearerToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${bearerToken}`);
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const token = csrfToken ?? readCookie("su_csrf");
    if (token) headers.set("X-CSRF-Token", token);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Cannot reach the API. Make sure the dev servers are running (`npm run dev`), then try again.",
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: string; message?: string }
    | T
    | null;

  if (!response.ok) {
    const error = payload as { error?: string; message?: string } | null;
    // Proxies and crashed processes can return HTML/empty bodies. Give the
    // user an actionable message instead of the generic "request could not be
    // completed" fallback.
    const fallback =
      response.status === 503
        ? "The API cannot reach the configured database. Check the Supabase connection and environment values, then try again."
        : response.status >= 500
          ? "The admin service is unavailable right now. Check that the API is running and try again."
          : `The request could not be completed (HTTP ${response.status}).`;
    throw new ApiError(
      response.status,
      error?.error ?? "REQUEST_FAILED",
      error?.message ?? fallback,
    );
  }

  return payload as T;
}
