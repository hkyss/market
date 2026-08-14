"use client";

import { useState } from "react";
import { orderChannel } from "@/modules/shared/domain";
import { useChannel } from "@/modules/realtime/ui";
import { Badge } from "@/ui";

export interface LiveOrderStatusProps {
  orderId: string;
  /** Rendered by the server; stands until the socket says otherwise. */
  status: string;
}

/**
 * The status the shop last told this customer. It changes under them when an
 * operator moves the order, which is the whole point — but the page is correct
 * without a connection, because the server rendered the same value.
 */
export function LiveOrderStatus({ orderId, status }: LiveOrderStatusProps) {
  const [current, setCurrent] = useState(status);

  useChannel(orderChannel(orderId), (event) => {
    if (event.name === "order.state_changed") setCurrent(event.payload.status);
  });

  return (
    <Badge
      tone={current === "cancelled" || current === "refunded" ? "critical" : "neutral"}
      aria-live="polite"
    >
      {current}
    </Badge>
  );
}
