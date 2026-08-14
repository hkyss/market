"use client";

import { ADMIN_CHANNEL, formatMoney, money } from "@/modules/shared/domain";
import { useChannel } from "@/modules/realtime/ui";
import { useToast } from "@/ui";

export interface ActivityToastLabels {
  readonly newOrder: string;
  readonly newEnquiry: string;
  readonly newReview: string;
  readonly newMessage: string;
  readonly outOfStock: string;
}

/**
 * Renders nothing. It exists so an operator with the back office open finds out
 * about an order without refreshing a list, which is the only reason the socket
 * reaches the admin at all.
 */
export function ActivityToasts({
  labels,
  locale
}: {
  labels: ActivityToastLabels;
  locale: string;
}) {
  const toast = useToast();

  useChannel(ADMIN_CHANNEL, (event) => {
    if (!toast) return;

    switch (event.name) {
      case "order.placed":
        toast.show({
          title: `${labels.newOrder} ${event.payload.number}`,
          description: formatMoney(
            money(event.payload.totalMinor, event.payload.currency as "USD"),
            locale
          ),
          href: `/admin/orders/${event.payload.number}`,
          tone: "positive"
        });
        return;

      case "submission.received":
        toast.show({
          title: labels.newEnquiry,
          description: event.payload.type.replace(/_/g, " "),
          href: "/admin/submissions"
        });
        return;

      case "review.submitted":
        toast.show({ title: labels.newReview, href: "/admin/reviews" });
        return;

      case "conversation.message":
        // Staff replies come back through the same channel; only a shopper
        // writing is news to the operator.
        if (event.payload.author === "shopper") {
          toast.show({ title: labels.newMessage, description: event.payload.body.slice(0, 90) });
        }
        return;

      case "stock.changed":
        if (event.payload.available === 0) {
          toast.show({ title: labels.outOfStock, tone: "caution" });
        }
        return;

      default:
        return;
    }
  });

  return null;
}
