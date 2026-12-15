const DEFAULT_UPSTREAM_ORIGIN = "https://jjdxrulwmktdrkkxufgb.supabase.co";
const DEFAULT_UPSTREAM_PREFIX = "/functions/v1";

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

      try {
        const method = request.method.toUpperCase();
        const hasBody = method !== "GET" && method !== "HEAD";
        const upstreamResponse = await fetch(targetUrl, {
          method,
          headers,
          body: hasBody ? request.body : undefined,
          redirect: "manual",
        });

        const responseHeaders = new Headers(upstreamResponse.headers);
        responseHeaders.delete("access-control-allow-origin");
        responseHeaders.delete("access-control-allow-credentials");
        responseHeaders.delete("access-control-expose-headers");

        return new Response(upstreamResponse.body, {
          status: upstreamResponse.status,
          statusText: upstreamResponse.statusText,
          headers: responseHeaders,
        });
      } catch (error) {
        console.error(
          JSON.stringify({
            level: "error",
            event: "api_proxy_error",
            method: request.method,
            path: url.pathname,
            message: error instanceof Error ? error.message : String(error),
          }),
        );
        return Response.json(
          {
            error: "UPSTREAM_UNAVAILABLE",
            message:
              "The API service is temporarily unreachable. Please try again.",
          },
          { status: 502 },
        );
      }
    }

    if (env?.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
