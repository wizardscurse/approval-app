import { defineConfig, loadEnv } from "vite";
import type { Plugin, ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage } from "node:http";

// ---------------------------------------------------------------------------
// Approval App dev server.
//
// This is NOT a business backend — it is config-only. The "backend" is the two
// seeded platform workflows (Lab4_ApprovalAppSubmit / Lab4_ApprovalAppList) + their `db`
// nodes. This Vite dev-server proxy does exactly two jobs:
//   1. Same-origin proxy `/api/*` -> the platform engine (kills browser CORS).
//   2. Mint + cache an M2M Bearer server-side and inject it on every proxied
//      request. The client_secret stays in process.env on the Node side and is
//      NEVER imported into src/, so it never reaches the browser bundle.
// ---------------------------------------------------------------------------

// Env resolution. Standalone `npm run dev` has no docker to inject env, so load
// the local `.env` via Vite's loadEnv (prefix '' = all keys, not just VITE_*).
// A real process.env value wins over the file, so the docker path — which sets
// these in the container environment — keeps behaving exactly as before.
const fileEnv = loadEnv(
  process.env.NODE_ENV ?? "development",
  process.cwd(),
  "",
);
const env: Record<string, string | undefined> = { ...fileEnv, ...process.env };

// Proxy target. The platform API base already includes `/api`, so we proxy the
// `/api` key to the ORIGIN (host without `/api`) and let the path pass through
// unchanged: `/api/workflows/...` -> `${PLATFORM_ORIGIN}/api/workflows/...`.
const PLATFORM_API_URL = env.PLATFORM_API_URL ?? "http://workflow-api:8000/api";
const platformUrl = new URL(PLATFORM_API_URL);
const PLATFORM_ORIGIN = platformUrl.origin; // e.g. http://workflow-api:8000

const CLIENT_ID = env.AUTH_TOKEN_CLIENT_ID ?? "runtimeClient";
const CLIENT_SECRET = env.AUTH_TOKEN_CLIENT_SECRET ?? "";

const WEB_PORT = Number(env.APPROVAL_WEB_PORT ?? 5173);

// We stash the minted token on the request object so the (synchronous) proxyReq
// handler can read it without awaiting (http-proxy sends headers synchronously,
// so awaiting inside proxyReq throws ERR_HTTP_HEADERS_SENT). The async mint
// happens in a connect middleware BEFORE the proxy runs.
type TokenizedReq = IncomingMessage & { __m2mToken?: string };

// ---- M2M token cache (module scope, server-side only) ---------------------
let cachedToken: string | null = null;
let tokenExpiry = 0; // epoch ms when the token expires

async function mintToken(): Promise<string> {
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    scope: "runtimeApi",
  });
  const res = await fetch(`${PLATFORM_ORIGIN}/api/auth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`M2M token mint failed: ${res.status} ${text}`);
  }
  const json = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };
  cachedToken = json.access_token;
  // Refresh when <60s left.
  tokenExpiry = Date.now() + (json.expires_in ?? 900) * 1000;
  return cachedToken;
}

async function getToken(forceRefresh = false): Promise<string> {
  const near = Date.now() > tokenExpiry - 60_000; // within 60s of expiry

  if (forceRefresh || !cachedToken || near) {
    return mintToken();
  }
  return cachedToken;
}

// Plugin: mint the Bearer in an async middleware (before the proxy) and stash it
// on the request. This is the only place async token work happens.
function m2mTokenPlugin(): Plugin {
  return {
    name: "approval-app-m2m-token",
    configureServer(server) {
      server.middlewares.use(async (req, _res, next) => {
        if (req.url && req.url.startsWith("/api")) {
          try {
            (req as TokenizedReq).__m2mToken = await getToken();
          } catch (err) {
            console.error("[proxy] failed to mint M2M token:", err);
          }
        }
        next();
      });
    },
  };
}

function apiProxy(): ProxyOptions {
  return {
    target: PLATFORM_ORIGIN,
    changeOrigin: true,
    // Keep `/api` in the path: `/api/...` -> `${PLATFORM_ORIGIN}/api/...`.
    configure: (proxy) => {
      // Read the token stashed by the middleware (synchronous — no await here).
      proxy.on("proxyReq", (proxyReq, req) => {
        const tok = (req as TokenizedReq).__m2mToken;
        if (tok) {
          proxyReq.setHeader("Authorization", `Bearer ${tok}`);
        }
        // This is a server-side M2M call, not a browser request. The platform
        // engine enforces Go CrossOriginProtection (CSRF) on unsafe methods and
        // rejects any request whose `Origin` header doesn't match the target
        // host. `changeOrigin` rewrites Host to the platform but leaves the
        // browser's `Origin: http://localhost:5173` intact, which the engine
        // sees as cross-origin -> 403. Strip browser-only cross-origin signals
        // so the forwarded request is treated as the same-origin M2M call it is.
        proxyReq.removeHeader("origin");
        proxyReq.removeHeader("referer");
        proxyReq.removeHeader("cookie");
      });

      // On a 401 from the platform, drop the cached token so the next request
      // re-mints (the 900s JWT may have expired off-schedule / been rotated).
      proxy.on("proxyRes", (proxyRes) => {
        if (proxyRes.statusCode === 401) {
          cachedToken = null;
          tokenExpiry = 0;
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), m2mTokenPlugin()],
  server: {
    host: true,
    port: WEB_PORT,
    // Fail loudly if WEB_PORT is already taken (e.g. the docker `approval-web`
    // container is already publishing it) instead of silently serving on the
    // next free port — which would leave hmr.clientPort below pointing at the
    // wrong server and produce "[vite] server connection lost" in the browser.
    strictPort: true,
    // HMR must reach the browser through the PUBLISHED host port, not the
    // in-container 5173, so set clientPort to the host APPROVAL_WEB_PORT.
    hmr: {
      clientPort: WEB_PORT,
    },
    proxy: {
      "/api": apiProxy(),
    },
  },
});
