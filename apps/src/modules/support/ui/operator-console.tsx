"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { ADMIN_CHANNEL, conversationChannel } from "@/modules/shared/domain";
import { useChannel, useRealtime } from "@/modules/realtime/ui";
import { Button, Card, EmptyState, Input } from "@/ui";
import { replyAction, threadAction } from "../application/actions";
import type { ConversationSummary, MessageRecord } from "../infrastructure/conversation-repository";

export interface OperatorConsoleProps {
  conversations: readonly ConversationSummary[];
  labels: {
    inbox: string;
    empty: string;
    guest: string;
    placeholder: string;
    send: string;
    typing: string;
    pick: string;
  };
}

const TYPING_VISIBLE_MS = 3_000;
const TYPING_THROTTLE_MS = 1_500;

/**
 * Two panes: who is waiting, and what they said. The list reorders itself as
 * messages arrive, so an operator watching it does not have to reload to notice
 * somebody new.
 */
export function OperatorConsole({ conversations, labels }: OperatorConsoleProps) {
  const realtime = useRealtime();
  const [rows, setRows] = useState(conversations);
  const [selected, setSelected] = useState<string | undefined>(conversations[0]?.id);
  const [messages, setMessages] = useState<readonly MessageRecord[]>([]);
  const [draft, setDraft] = useState("");
  const [shopperTyping, setShopperTyping] = useState(false);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async (conversationId: string) => {
    setSelected(conversationId);
    setMessages(await threadAction(conversationId));
    setRows((current) =>
      current.map((row) => (row.id === conversationId ? { ...row, unreadForStaff: 0 } : row))
    );
  }, []);

  // Opens the newest thread once, so the pane is not blank on arrival.
  // Afterwards the operator chooses and this stays out of the way.
  const openedFirst = useRef(false);
  useEffect(() => {
    if (openedFirst.current || !selected) return;
    openedFirst.current = true;
    void load(selected);
  }, [selected, load]);

  // Everything landing in the back office, so the list stays ordered by who
  // spoke last even while a different thread is open.
  useChannel(ADMIN_CHANNEL, (event) => {
    if (event.name !== "conversation.message") return;
    const { conversationId, author, body } = event.payload;

    setRows((current) => {
      const found = current.find((row) => row.id === conversationId);
      const updated: ConversationSummary = found
        ? {
            ...found,
            lastMessage: body,
            unreadForStaff:
              author === "shopper" && conversationId !== selected
                ? found.unreadForStaff + 1
                : found.unreadForStaff
          }
        : { id: conversationId, state: "open", unreadForStaff: 1, lastMessage: body };
      return [updated, ...current.filter((row) => row.id !== conversationId)];
    });
  });

  useChannel(selected ? conversationChannel(selected) : undefined, (event) => {
    if (event.name !== "conversation.message") return;
    setMessages((current) =>
      current.some((message) => message.id === event.payload.messageId)
        ? current
        : [
            ...current,
            {
              id: event.payload.messageId,
              author: event.payload.author,
              body: event.payload.body,
              sentAt: new Date(event.payload.sentAt)
            }
          ]
    );
    if (event.payload.author === "shopper") setShopperTyping(false);
  });

  useEffect(() => {
    if (!realtime) return;
    return realtime.onTyping((id, who) => {
      if (id !== selected || who !== "shopper") return;
      setShopperTyping(true);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setShopperTyping(false), TYPING_VISIBLE_MS);
    });
  }, [realtime, selected]);

  const submit = async (): Promise<void> => {
    const body = draft.trim();
    if (!body || !selected) return;
    setDraft("");
    await replyAction(selected, body);
  };

  const announceTyping = (): void => {
    if (!selected || !realtime) return;
    const now = Date.now();
    if (now - lastTypingSent.current < TYPING_THROTTLE_MS) return;
    lastTypingSent.current = now;
    realtime.send({ type: "typing", conversationId: selected });
  };

  if (rows.length === 0) return <EmptyState title={labels.empty} />;

  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
      <nav aria-label={labels.inbox} className="flex flex-col gap-1">
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => void load(row.id)}
            aria-current={row.id === selected}
            className={`rounded-md border px-3 py-2 text-left text-sm ${
              row.id === selected
                ? "border-[var(--accent)]"
                : "border-[var(--line)] hover:border-[var(--line-strong)]"
            }`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="truncate">
                {row.customerName ?? row.customerEmail ?? labels.guest}
              </span>
              {row.unreadForStaff > 0 ? (
                <span className="shrink-0 rounded-full bg-[var(--color-critical)] px-1.5 text-2xs text-[var(--content-inverse)]">
                  {row.unreadForStaff}
                </span>
              ) : null}
            </span>
            {row.lastMessage ? (
              <span className="mt-0.5 block truncate text-2xs text-[var(--content-subtle)]">
                {row.lastMessage}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      <Card>
        {selected ? (
          <>
            <ul className="flex max-h-[26rem] flex-col gap-2 overflow-y-auto" aria-live="polite">
              {messages.map((message) => (
                <li
                  key={message.id}
                  className={
                    message.author === "staff"
                      ? "self-end rounded-lg rounded-br-sm bg-[var(--accent)] px-3 py-1.5 text-sm text-[var(--accent-content)]"
                      : "self-start rounded-lg rounded-bl-sm bg-[var(--surface-sunken)] px-3 py-1.5 text-sm"
                  }
                >
                  {message.body}
                </li>
              ))}
            </ul>
            {shopperTyping ? (
              <p className="mt-2 text-2xs text-[var(--content-subtle)]">{labels.typing}</p>
            ) : null}

            <form
              className="mt-3 flex gap-2"
              onSubmit={(formEvent) => {
                formEvent.preventDefault();
                void submit();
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
              <Button type="submit" aria-label={labels.send}>
                <Send className="size-4" />
              </Button>
            </form>
          </>
        ) : (
          <EmptyState title={labels.pick} />
        )}
      </Card>
    </div>
  );
}
