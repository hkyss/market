"use client";

import { useEffect } from "react";

/**
 * Registers the worker after the page has settled, so it never competes with
 * the first render for bandwidth. Renders nothing.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const register = (): void => {
      void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        // A failed registration costs installability and push, not the shop.
        console.warn("[pwa] service worker refused", error);
      });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register);
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
