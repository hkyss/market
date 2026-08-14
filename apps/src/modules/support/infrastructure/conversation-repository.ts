import { sql } from "drizzle-orm";
import { AppError, db, outbox, systemClock, toDate } from "@/modules/shared";

export interface ConversationRecord {
  readonly id: string;
  readonly state: "open" | "closed";
  readonly customerId?: string;
  readonly cartToken?: string;
}

export interface MessageRecord {
  readonly id: string;
  readonly author: "shopper" | "staff";
  readonly authorName?: string;
  readonly body: string;
  readonly sentAt: Date;
}

export interface ConversationSummary extends ConversationRecord {
  readonly lastMessageAt?: Date;
  readonly lastMessage?: string;
  readonly unreadForStaff: number;
  readonly customerName?: string;
  readonly customerEmail?: string;
}

interface MessageRow extends Record<string, unknown> {
  id: string;
  author: "shopper" | "staff";
  author_name: string | null;
  body: string;
  sent_at: Date | string;
}

function toMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    author: row.author,
    body: row.body,
    sentAt: toDate(row.sent_at),
    ...(row.author_name ? { authorName: row.author_name } : {})
  };
}

/**
 * A shopper has at most one open conversation. Reopening an old one keeps the
 * history in front of both parties instead of starting a blank thread every
 * time the widget is closed.
 */
export async function openConversationFor(identity: {
  customerId?: string;
  cartToken?: string;
  locale: string;
}): Promise<ConversationRecord> {
  if (!identity.customerId && !identity.cartToken) {
    throw AppError.validation("A conversation needs a customer or a cart token");
  }

  const existing = await db().execute<{
    id: string;
    state: "open" | "closed";
    customer_id: string | null;
    cart_token: string | null;
  }>(sql`
    SELECT id, state, customer_id, cart_token FROM conversation
    WHERE state = 'open'
      AND (
        (${identity.customerId ?? null}::uuid IS NOT NULL AND customer_id = ${identity.customerId ?? null}::uuid)
        OR (${identity.cartToken ?? null}::text IS NOT NULL AND cart_token = ${identity.cartToken ?? null})
      )
    ORDER BY created_at DESC
    LIMIT 1
  `);

  const found = existing[0];
  if (found) {
    // A guest who has just signed in keeps the thread they were already in.
    if (identity.customerId && !found.customer_id) {
      await db().execute(sql`
        UPDATE conversation SET customer_id = ${identity.customerId}::uuid, updated_at = now()
        WHERE id = ${found.id}::uuid
      `);
    }
    return {
      id: found.id,
      state: found.state,
      ...(identity.customerId ?? found.customer_id
        ? { customerId: identity.customerId ?? found.customer_id! }
        : {}),
      ...(found.cart_token ? { cartToken: found.cart_token } : {})
    };
  }

  const created = await db().execute<{ id: string }>(sql`
    INSERT INTO conversation (customer_id, cart_token, locale)
    VALUES (${identity.customerId ?? null}::uuid, ${identity.cartToken ?? null}, ${identity.locale})
    RETURNING id
  `);
  const id = created[0]?.id;
  if (!id) throw AppError.conflict("Conversation could not be created");

  return {
    id,
    state: "open",
    ...(identity.customerId ? { customerId: identity.customerId } : {}),
    ...(identity.cartToken ? { cartToken: identity.cartToken } : {})
  };
}

/** Which conversations a viewer takes part in, for subscription authorization. */
export async function conversationIdsFor(identity: {
  customerId?: string;
  cartToken?: string;
}): Promise<string[]> {
  if (!identity.customerId && !identity.cartToken) return [];
  const rows = await db().execute<{ id: string }>(sql`
    SELECT id FROM conversation
    WHERE (${identity.customerId ?? null}::uuid IS NOT NULL AND customer_id = ${identity.customerId ?? null}::uuid)
       OR (${identity.cartToken ?? null}::text IS NOT NULL AND cart_token = ${identity.cartToken ?? null})
  `);
  return rows.map((row) => row.id);
}

export async function messagesIn(
  conversationId: string,
  afterId?: string
): Promise<MessageRecord[]> {
  const rows = await db().execute<MessageRow>(sql`
    SELECT id, author, author_name, body, sent_at FROM conversation_message
    WHERE conversation_id = ${conversationId}::uuid
      AND (${afterId ?? null}::uuid IS NULL OR sent_at > (
        SELECT sent_at FROM conversation_message WHERE id = ${afterId ?? null}::uuid
      ))
    ORDER BY sent_at
    LIMIT 200
  `);
  return rows.map(toMessage);
}

/**
 * Writes the message and the news of it in one transaction, so the relay can
 * never announce a message the database does not have.
 */
export async function appendMessage(input: {
  conversationId: string;
  author: "shopper" | "staff";
  authorName?: string;
  body: string;
}): Promise<MessageRecord> {
  const now = systemClock.now();

  return db().transaction(async (tx) => {
    const inserted = await tx.execute<MessageRow>(sql`
      INSERT INTO conversation_message (conversation_id, author, author_name, body)
      VALUES (${input.conversationId}::uuid, ${input.author}::message_author,
              ${input.authorName ?? null}, ${input.body})
      RETURNING id, author, author_name, body, sent_at
    `);
    const row = inserted[0];
    if (!row) throw AppError.conflict("Message could not be stored");

    await tx.execute(sql`
      UPDATE conversation
      SET last_message_at = now(), state = 'open', updated_at = now()
      WHERE id = ${input.conversationId}::uuid
    `);

    await outbox(tx).append(
      [
        {
          name: "conversation.message",
          payload: {
            conversationId: input.conversationId,
            messageId: row.id,
            author: input.author,
            body: input.body,
            sentAt: toDate(row.sent_at).toISOString()
          }
        }
      ],
      now
    );

    return toMessage(row);
  });
}

export async function markRead(
  conversationId: string,
  by: "shopper" | "staff"
): Promise<void> {
  const column = by === "staff" ? sql`staff_read_at` : sql`shopper_read_at`;
  await db().transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE conversation SET ${column} = now(), updated_at = now()
      WHERE id = ${conversationId}::uuid
    `);
    await outbox(tx).append(
      [
        {
          name: "conversation.read",
          payload: { conversationId, by, at: systemClock.now().toISOString() }
        }
      ],
      systemClock.now()
    );
  });
}

/** The operator inbox: newest activity first, with what is still unanswered. */
export async function staffInbox(): Promise<ConversationSummary[]> {
  const rows = await db().execute<{
    id: string;
    state: "open" | "closed";
    customer_id: string | null;
    cart_token: string | null;
    last_message_at: Date | string | null;
    last_message: string | null;
    unread: string;
    customer_name: string | null;
    customer_email: string | null;
  }>(sql`
    SELECT c.id, c.state, c.customer_id, c.cart_token, c.last_message_at,
           (SELECT body FROM conversation_message m
            WHERE m.conversation_id = c.id ORDER BY m.sent_at DESC LIMIT 1) AS last_message,
           (SELECT count(*) FROM conversation_message m
            WHERE m.conversation_id = c.id AND m.author = 'shopper'
              AND (c.staff_read_at IS NULL OR m.sent_at > c.staff_read_at)) AS unread,
           nullif(trim(concat_ws(' ', cu.first_name, cu.last_name)), '') AS customer_name,
           cu.email AS customer_email
    FROM conversation c
    LEFT JOIN customer cu ON cu.id = c.customer_id
    ORDER BY c.last_message_at DESC NULLS LAST
    LIMIT 100
  `);

  return rows.map((row) => ({
    id: row.id,
    state: row.state,
    unreadForStaff: Number(row.unread),
    ...(row.customer_id ? { customerId: row.customer_id } : {}),
    ...(row.cart_token ? { cartToken: row.cart_token } : {}),
    ...(row.last_message_at ? { lastMessageAt: toDate(row.last_message_at) } : {}),
    ...(row.last_message ? { lastMessage: row.last_message } : {}),
    ...(row.customer_name ? { customerName: row.customer_name } : {}),
    ...(row.customer_email ? { customerEmail: row.customer_email } : {})
  }));
}
