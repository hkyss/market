"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/ui";
import { pushSetupAction, subscribeAction, unsubscribeAction } from "../application/actions";

export interface PushToggleProps {
  labels: {
    enable: string;
    enabled: string;
    blocked: string;
    unsupported: string;
  };
}

type State = "checking" | "unsupported" | "unavailable" | "off" | "on" | "blocked";

/** base64url is what the VAPID key is published as; the API wants bytes. */
function urlBase64ToBytes(value: string): ArrayBuffer {
  const padded = value.padEnd(value.length + ((4 - (value.length % 4)) % 4), "=");
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes.buffer;
}

/**
 * Only offered to a signed-in shopper, because a notification about an order
 * has to belong to an account rather than to whichever browser asked.
 *
 * Permission is requested on a click, never on load: a prompt nobody invited is
 * the fastest way to be blocked for good.
 */
export function PushToggle({ labels }: PushToggleProps) {
  const [state, setState] = useState<State>("checking");
  const [publicKey, setPublicKey] = useState("");

  useEffect(() => {
    let live = true;

    const check = async (): Promise<void> => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        if (live) setState("unsupported");
        return;
      }

      const setup = await pushSetupAction();
      if (!live) return;
      if (!setup.available) {
        setState("unavailable");
        return;
      }
      setPublicKey(setup.publicKey);

      if (Notification.permission === "denied") {
        setState("blocked");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (live) setState(existing ? "on" : "off");
    };

    void check();
    return () => {
      live = false;
    };
  }, []);

  const enable = async (): Promise<void> => {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setState(permission === "denied" ? "blocked" : "off");
      return;
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToBytes(publicKey)
    });

    const result = await subscribeAction(JSON.parse(JSON.stringify(subscription)));
    setState(result.ok ? "on" : "off");
  };

  const disable = async (): Promise<void> => {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await unsubscribeAction(subscription.endpoint);
      await subscription.unsubscribe();
    }
    setState("off");
  };

  if (state === "checking" || state === "unavailable") return null;

  if (state === "unsupported") {
    return <p className="text-2xs text-[var(--content-subtle)]">{labels.unsupported}</p>;
  }

  if (state === "blocked") {
    return <p className="text-2xs text-[var(--content-subtle)]">{labels.blocked}</p>;
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => void (state === "on" ? disable() : enable())}
    >
      {state === "on" ? <BellOff className="size-4" /> : <Bell className="size-4" />}
      {state === "on" ? labels.enabled : labels.enable}
    </Button>
  );
}
