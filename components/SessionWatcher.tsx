"use client";

import { useEffect } from "react";

/**
 * If the session ends while a page is open (it expired, or the user signed out
 * in another tab), the API answers 401. Instead of each component handling
 * that, this watches every app API call and sends the user to sign in,
 * returning to the same page afterwards.
 */
export default function SessionWatcher() {
  useEffect(() => {
    const original = window.fetch;
    let redirecting = false;
    window.fetch = async (...args) => {
      const response = await original(...args);
      const input = args[0];
      const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, window.location.href);
      if (
        response.status === 401 &&
        !redirecting &&
        url.origin === window.location.origin &&
        url.pathname.startsWith("/api/") &&
        !url.pathname.startsWith("/api/auth/")
      ) {
        redirecting = true;
        const here = window.location.pathname + window.location.search;
        window.location.assign(here === "/" ? "/login" : `/login?next=${encodeURIComponent(here)}`);
      }
      return response;
    };
    return () => {
      window.fetch = original;
    };
  }, []);

  return null;
}
