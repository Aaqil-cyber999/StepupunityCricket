const DEFAULT_UPSTREAM_ORIGIN = "https://jjdxrulwmktdrkkxufgb.supabase.co";
const DEFAULT_UPSTREAM_PREFIX = "/functions/v1";
const UPSTREAM_TIMEOUT_MS = 15_000;

function applySecurityHeaders(headers) {
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains",
  );
}

function apiCacheControl(pathname, method, requestHeaders) {
  if (method !== "GET" && method !== "HEAD") {
    return "private, no-store";
  }
  if (
    pathname.startsWith("/api/v1/admin") ||
    pathname.startsWith("/api/v1/auth") ||
    pathname.startsWith("/api/v1/team-portal") ||
    requestHeaders.has("authorization") ||
    requestHeaders.has("x-team-token") ||
    requestHeaders.has("cookie")
  ) {
    return "private, no-store";
  }
  if (pathname.startsWith("/api/v1/matches")) {
    // 2s edge micro-cache shields Postgres under burst traffic while keeping live scores current.
    return "public, max-age=0, s-maxage=2, stale-while-revalidate=4";
  }
  if (
    pathname.startsWith("/api/v1/summary") ||
    pathname.startsWith("/api/v1/leaderboards") ||
    pathname.startsWith("/api/v1/tournaments") ||
    pathname.startsWith("/api/v1/teams") ||
    pathname.startsWith("/api/v1/players")
  ) {
    return "public, max-age=5, s-maxage=15, stale-while-revalidate=30";
  }
  return "private, no-store";
}

function staticCacheControl(pathname, contentType) {
  if (pathname.startsWith("/assets/")) {
    return "public, max-age=31536000, immutable";
  }
  if (
    pathname === "/sw.js" ||
    pathname.endsWith(".webmanifest") ||
    pathname === "/index.html" ||
    contentType.includes("text/html")
  ) {
    return "no-cache, must-revalidate";
  }
  if (pathname.startsWith("/icons/") || pathname.startsWith("/demo-data/")) {
    return "public, max-age=86400, stale-while-revalidate=604800";
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const upstreamOrigin = (
        env?.UPSTREAM_API_ORIGIN || DEFAULT_UPSTREAM_ORIGIN
      ).replace(/\/+$/, "");
      const upstreamPrefix = (
        env?.UPSTREAM_API_PREFIX || DEFAULT_UPSTREAM_PREFIX
      ).replace(/\/+$/, "");
      const targetUrl = `${upstreamOrigin}${upstreamPrefix}${url.pathname}${url.search}`;

      const headers = new Headers(request.headers);
      headers.delete("host");
      headers.delete("origin");

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

      try {
        const method = request.method.toUpperCase();
        const hasBody = method !== "GET" && method !== "HEAD";
        const upstreamResponse = await fetch(targetUrl, {
          method,
          headers,
          body: hasBody ? request.body : undefined,
          redirect: "manual",
          signal: controller.signal,
        });

        const responseHeaders = new Headers(upstreamResponse.headers);
        responseHeaders.delete("access-control-allow-origin");
        responseHeaders.delete("access-control-allow-credentials");
        responseHeaders.delete("access-control-expose-headers");

        if (upstreamResponse.ok) {
          responseHeaders.set(
            "Cache-Control",
            apiCacheControl(url.pathname, method, request.headers),
          );
        } else {
          responseHeaders.set("Cache-Control", "private, no-store");
        }
        applySecurityHeaders(responseHeaders);

        return new Response(upstreamResponse.body, {
          status: upstreamResponse.status,
          statusText: upstreamResponse.statusText,
          headers: responseHeaders,
        });
      } catch (error) {
        const isTimeout =
          error instanceof Error && error.name === "AbortError";
        console.error(
          JSON.stringify({
            level: "error",
            event: isTimeout ? "api_proxy_timeout" : "api_proxy_error",
            method: request.method,
            path: url.pathname,
            message: error instanceof Error ? error.message : String(error),
          }),
        );
        const errHeaders = new Headers({
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "private, no-store",
        });
        applySecurityHeaders(errHeaders);
        return new Response(
          JSON.stringify({
            error: isTimeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
            message: isTimeout
              ? "The API took too long to respond. Please try again."
              : "The API service is temporarily unreachable. Please try again.",
          }),
          { status: isTimeout ? 504 : 502, headers: errHeaders },
        );
      } finally {
        clearTimeout(timeoutId);
      }
    }

    if (env?.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      const headers = new Headers(assetResponse.headers);
      const contentType = headers.get("content-type") || "";
      const cacheControl = staticCacheControl(url.pathname, contentType);
      if (cacheControl) {
        headers.set("Cache-Control", cacheControl);
      }
      applySecurityHeaders(headers);
      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers,
      });
    }

    return new Response("Not Found", { status: 404 });
  },
};
