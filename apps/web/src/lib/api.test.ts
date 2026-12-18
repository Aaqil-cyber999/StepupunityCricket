import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "./api";

describe("apiFetch", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("deduplicates concurrent GET requests to the same path", async () => {
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const p1 = apiFetch<{ ok: boolean }>("/matches");
    const p2 = apiFetch<{ ok: boolean }>("/matches");

    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch?.(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
  });

  it("does not deduplicate POST requests", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ saved: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await Promise.all([
      apiFetch("/auth/logout", { method: "POST" }),
      apiFetch("/auth/logout", { method: "POST" }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("maps AbortError to ApiError with TIMEOUT code", async () => {
    const abortErr = new DOMException("The operation was aborted", "AbortError");
    const fetchMock = vi.fn(async () => {
      throw abortErr;
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(apiFetch("/summary")).rejects.toMatchObject({
      name: "ApiError",
      status: 0,
      code: "TIMEOUT",
    });
  });

  it("throws ApiError with parsed server error code and status", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          error: "RATE_LIMITED",
          message: "Too many requests.",
        }),
        {
          status: 429,
          headers: { "Content-Type": "application/json" },
        },
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(apiFetch("/auth/login", { method: "POST" })).rejects.toEqual(
      new ApiError(429, "RATE_LIMITED", "Too many requests."),
    );
  });
});
