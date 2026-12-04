"use client";

import { useEffect } from "react";

const SAME_ORIGIN_API = process.env.NEXT_PUBLIC_SAME_ORIGIN_API === "1";
const API_ORIGIN = new URL(
  process.env.NEXT_PUBLIC_API_URL || "https://vantro-flow-backend-production.up.railway.app"
).origin;

function csrfToken(): string | null {
  const name = SAME_ORIGIN_API ? "__Host-vantro_csrf" : "vantro_csrf";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[-]/g, "\\-")}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function unsafe(method: string) {
  return !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

/**
 * Migration boundary for legacy screens that directly call fetch(). It only
 * touches requests sent to the configured API origin (or, in same-origin mode,
 * this app's own /api/*); third-party requests keep their browser behaviour.
 *
 * Same-origin mode: a request a legacy screen aims at the API's own origin is
 * sent to this app's /api/* proxy instead, without any Authorization header
 * (the session is the host-only cookie), so no screen can bypass the proxy.
 */
export default function AuthenticatedRequestBridge() {
  useEffect(() => {
    const nativeFetch = window.fetch.bind(window);

    const bridgedFetch: typeof window.fetch = (input, init = {}) => {
      const raw = input instanceof Request ? input.url : String(input);
      let url: URL;
      try {
        url = new URL(raw, window.location.origin);
      } catch {
        return nativeFetch(input, init);
      }
      const toApi = url.origin === API_ORIGIN;
      const toProxy = SAME_ORIGIN_API && url.origin === window.location.origin && url.pathname.startsWith("/api/");
      if (!toApi && !toProxy) return nativeFetch(input, init);

      const headers = new Headers(input instanceof Request ? input.headers : undefined);
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
      const method = init.method || (input instanceof Request ? input.method : "GET");
      let target: RequestInfo | URL = input;
      if (SAME_ORIGIN_API) {
        // The proxy forwards only the signup pre-verification bearer; a session token is never sent.
        const auth = headers.get("Authorization");
        const preVerify = url.pathname === "/api/auth/verify-otp" || url.pathname === "/api/auth/resend-otp";
        if (auth && !preVerify) headers.delete("Authorization");
        if (toApi) target = `${url.pathname}${url.search}`;
      }
      const csrf = csrfToken();
      if (unsafe(method) && csrf && !headers.has("Authorization") && !headers.has("X-CSRF-Token")) {
        headers.set("X-CSRF-Token", csrf);
      }
      const body = init.body !== undefined ? init.body : input instanceof Request && toApi && SAME_ORIGIN_API ? input.clone().body : undefined;
      const credentials: RequestCredentials = SAME_ORIGIN_API ? "same-origin" : init.credentials || "include";
      return nativeFetch(target, {
        ...init,
        method,
        headers,
        credentials,
        ...(body !== undefined && body !== null ? { body, duplex: "half" } as RequestInit : {}),
      });
    };

    window.fetch = bridgedFetch;
    return () => {
      if (window.fetch === bridgedFetch) window.fetch = nativeFetch;
    };
  }, []);

  return null;
}
