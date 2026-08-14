"use server";

import { currentCustomer, requireStaff } from "@/modules/identity";
import { ensureCart } from "@/modules/cart";
import {
  appendMessage,
  markRead,
  messagesIn,
  openConversationFor
} from "../infrastructure/conversation-repository";
import type { MessageRecord } from "../infrastructure/conversation-repository";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

export interface ConversationView {
  readonly conversationId: string;
  readonly messages: readonly MessageRecord[];
}

/**
 * Called when a shopper actually opens the widget, not on every page view: a
 * visitor who never asks anything leaves no conversation behind.
 *
 * A guest is identified by their cart token, which is also what gives them a
 * basket, so opening the chat gives them one. That is the identity the glossary
 * already defines for an anonymous shopper.
 */
export async function openConversationAction(): Promise<ConversationView> {
  const customer = await currentCustomer();
  const cart = await ensureCart();

  const conversation = await openConversationFor({
    ...(customer ? { customerId: customer.id } : {}),
    cartToken: cart.token,
    locale: LOCALE
  });

  return {
    conversationId: conversation.id,
    messages: await messagesIn(conversation.id)
  };
}

/**
 * The socket carries a shopper's message; this is the operator's path, which
 * re-checks the role rather than trusting the layout guard, like every other
 * back-office mutation.
 */
export async function replyAction(conversationId: string, body: string): Promise<void> {
  const viewer = await requireStaff();
  const trimmed = body.trim();
  if (!conversationId || trimmed.length === 0) return;

  await appendMessage({
    conversationId,
    author: "staff",
    authorName: viewer.email,
    body: trimmed.slice(0, 4_000)
  });
}

/** Reading a thread is a back-office action and is guarded the same way. */
export async function threadAction(conversationId: string): Promise<readonly MessageRecord[]> {
  await requireStaff();
  const messages = await messagesIn(conversationId);
  await markRead(conversationId, "staff");
  return messages;
}
