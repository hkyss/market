"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { conversationChannel } from "@/modules/shared/domain";
import { useChannel, useRealtime } from "@/modules/realtime/ui";
import { Button, Input } from "@/ui";
import { openConversationAction } from "../application/actions";

export interface ChatLabels {
  readonly open: string;
  readonly title: string;
  readonly online: string;
  readonly offline: string;
  readonly placeholder: string;
  readonly send: string;
  readonly close: string;
  readonly typing: string;
  readonly empty: string;
}

interface Line {
  readonly id: string;
  readonly author: "shopper" | "staff";
  readonly body: string;
}

const TYPING_VISIBLE_MS = 3_000;
const TYPING_THROTTLE_MS = 1_500;

/**
 * The shopper's half of a Conversation. Messages are sent over the socket but
 * stored before they come back, so what is on screen is what the server has —
 * a draft that fails to send stays in the box rather than appearing as sent.
 */
export function ChatWidget({ labels }: { labels: ChatLabels }) {
  const realtime = useRealtime();
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [staffTyping, setStaffTyping] = useState(false);
  const [unread, setUnread] = useState(0);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bottom = useRef<HTMLDivElement>(null);

  useChannel(conversationId ? conversationChannel(conversationId) : undefined, (event) => {
    if (event.name !== "conversation.message") return;
    setLines((current) =>
      current.some((line) => line.id === event.payload.messageId)
        ? current
        : [
            ...current,
            {
              id: event.payload.messageId,
              author: event.payload.author,
              body: event.payload.body
            }
          ]
    );
    if (event.payload.author === "staff") {
      setStaffTyping(false);
      setUnread((count) => (open ? 0 : count + 1));
    }
  });

  useEffect(() => {
    if (!realtime) return;
    return realtime.onTyping((id, who) => {
      if (id !== conversationId || who !== "staff") return;
      setStaffTyping(true);
      // Each keystroke pushes the indicator out rather than stacking timers.
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setStaffTyping(false), TYPING_VISIBLE_MS);
    });
  }, [realtime, conversationId]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [lines.length, staffTyping]);

  const start = useCallback(async () => {
    setOpen(true);
    setUnread(0);
    if (conversationId) return;
    const view = await openConversationAction();
    setConversationId(view.conversationId);
    setLines(view.messages.map((m) => ({ id: m.id, author: m.author, body: m.body })));
  }, [conversationId]);

  const submit = (): void => {
    const body = draft.trim();
    if (!body || !conversationId || !realtime) return;
    // The draft is cleared only once the socket has actually taken it. A
    // reconnecting widget keeps what was typed instead of swallowing it.
    if (realtime.send({ type: "say", conversationId, body, nonce: `${Date.now()}` })) {
      setDraft("");
    }
  };

  const announceTyping = (): void => {
    if (!conversationId || !realtime) return;
    const now = Date.now();
    if (now - lastTypingSent.current < TYPING_THROTTLE_MS) return;
    lastTypingSent.current = now;
    realtime.send({ type: "typing", conversationId });
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => void start()}
        aria-label={labels.open}
        className="fixed bottom-4 right-4 z-40 flex size-12 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-content)] shadow-lg hover:opacity-90"
      >
        <MessageCircle className="size-5" />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-[var(--color-critical)] text-2xs text-[var(--content-inverse)]">
            {unread}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <section
      aria-label={labels.title}
      className="fixed bottom-4 right-4 z-40 flex h-[28rem] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)] shadow-xl"
    >
      <header className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2">
        <div>
          <p className="text-sm font-medium">{labels.title}</p>
          <p className="text-2xs text-[var(--content-subtle)]">
            {realtime?.supportOnline ? labels.online : labels.offline}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={labels.close}
          className="rounded p-1 text-[var(--content-subtle)] hover:text-[var(--content)]"
        >
          <X className="size-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-3" aria-live="polite">
        {lines.length === 0 ? (
          <p className="text-2xs text-[var(--content-subtle)]">{labels.empty}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {lines.map((line) => (
              <li
                key={line.id}
                className={
                  line.author === "shopper"
                    ? "self-end rounded-lg rounded-br-sm bg-[var(--accent)] px-3 py-1.5 text-sm text-[var(--accent-content)]"
                    : "self-start rounded-lg rounded-bl-sm bg-[var(--surface-sunken)] px-3 py-1.5 text-sm"
                }
              >
                {line.body}
              </li>
            ))}
          </ul>
        )}
        {staffTyping ? (
          <p className="mt-2 text-2xs text-[var(--content-subtle)]">{labels.typing}</p>
        ) : null}
        <div ref={bottom} />
      </div>

      <form
        className="flex gap-2 border-t border-[var(--line)] p-2"
        onSubmit={(formEvent) => {
          formEvent.preventDefault();
          submit();
        }}
      >
        <Input
          value={draft}
          onChange={(inputEvent) => {
            setDraft(inputEvent.target.value);
            announceTyping();
          }}
          placeholder={labels.placeholder}
          aria-label={labels.placeholder}
          maxLength={4000}
        />
        <Button
          type="submit"
          aria-label={labels.send}
          disabled={!conversationId || !realtime?.connected}
        >
          <Send className="size-4" />
        </Button>
      </form>
    </section>
  );
}
