export const origin = "http://127.0.0.1:3447";
export const offline = Object.freeze({
  NEXT_PUBLIC_SITE_URL: origin,
  NEXT_PUBLIC_SUPABASE_URL: "https://supabase.invalid",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "offline",
  SUPABASE_SERVICE_ROLE_KEY: "offline",
  NEXT_PUBLIC_DISABLE_THIRD_PARTY_MEASUREMENT: "1",
});

export function isolatedEnvironment(source) {
  // Do not inherit app credentials, shell overrides, Node preload hooks or Wrangler profiles.
  const env = { ...offline, CI: "1", NEXT_TELEMETRY_DISABLED: "1", WRANGLER_SEND_METRICS: "false", npm_config_offline: "true" };
  for (const name of ["PATH", "TMPDIR", "LANG"]) {
    if (source[name]) env[name] = source[name];
  }
  return env;
}

export function outboundGuard() {
  const counts = { probes: 0, fixtures: 0, blocked: 0 };
  return {
    counts,
    outboundService(request) {
      const url = new URL(request.url);
      if (url.href === "https://isolation-check.invalid/") {
        counts.probes++;
        return new Response("isolated", { status: 403 });
      }
      // Only synthetic invitation and share lookups may read an empty result.
      if (request.method === "GET" && url.origin === offline.NEXT_PUBLIC_SUPABASE_URL &&
          url.pathname === "/rest/v1/users" && url.searchParams.get("invite_code") === "eq.localFixture" &&
          ["display_name", "display_name,scores"].includes(url.searchParams.get("select")) &&
          request.headers.get("apikey") === offline.SUPABASE_SERVICE_ROLE_KEY) {
        counts.fixtures++;
        return Response.json([]);
      }
      // Record no URLs, headers or payloads. The runner fails even if the app catches the error.
      counts.blocked++;
      return new Response("Outbound request denied", { status: 403 });
    },
  };
}

// Require a live response from the guarded Worker before navigating to a synthetic invitation.
export async function requireIsolatedWorker(target) {
  if (target !== origin) throw new Error("Unexpected QA origin");
  const response = await fetch(origin + "/__qa_isolation", { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (response.status !== 403 || await response.text() !== "isolated") {
    throw new Error("Unprotected local server. Use npm run verify:cf:isolated.");
  }
}

export const browserArgs = [
  "--disable-background-networking", "--disable-quic",
  "--proxy-server=http://127.0.0.1:1", "--proxy-bypass-list=<-loopback>;127.0.0.1:3447",
];
