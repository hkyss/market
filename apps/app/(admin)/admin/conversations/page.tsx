import { requireStaff } from "@/modules/identity";
import { staffInbox } from "@/modules/support";
import { OperatorConsole } from "@/modules/support/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

/** Reads a live inbox on every request; nothing here is worth caching. */
export const dynamic = "force-dynamic";

export default async function AdminConversationsPage() {
  await requireStaff();
  const copy = dictionary(LOCALE);
  const conversations = await staffInbox();

  return (
    <section>
      <h1 className="mb-5 text-lg tracking-tightest">{copy.admin.conversations}</h1>
      <OperatorConsole
        conversations={conversations}
        labels={{
          inbox: copy.admin.conversations,
          empty: copy.support.noConversations,
          guest: copy.support.guest,
          placeholder: copy.support.placeholder,
          send: copy.support.send,
          typing: copy.support.shopperTyping,
          pick: copy.support.pickConversation
        }}
      />
    </section>
  );
}
