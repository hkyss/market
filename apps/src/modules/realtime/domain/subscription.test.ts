import { describe, expect, it } from "vitest";
import {
  ANONYMOUS,
  grantable,
  maySubscribe,
  resolveChannel,
  SELF_CART_CHANNEL,
  type Viewer
} from "./subscription";

const staff: Viewer = { isStaff: true, orderIds: [], conversationIds: [] };
const shopper: Viewer = {
  isStaff: false,
  customerId: "c-1",
  cartToken: "token-a",
  orderIds: ["order-1"],
  conversationIds: ["conv-1"]
};

describe("subscription authorization", () => {
  it("refuses a channel it does not recognise", () => {
    expect(maySubscribe(staff, "everything")).toBe(false);
    expect(maySubscribe(staff, "user:1")).toBe(false);
    expect(maySubscribe(shopper, "")).toBe(false);
  });

  it("lets anyone watch availability, which is already on the page", () => {
    expect(maySubscribe(ANONYMOUS, "variant:v-1")).toBe(true);
  });

  it("keeps the back office to staff", () => {
    expect(maySubscribe(staff, "admin")).toBe(true);
    expect(maySubscribe(shopper, "admin")).toBe(false);
    expect(maySubscribe(ANONYMOUS, "admin")).toBe(false);
  });

  it("gives an order to its owner and to staff, and to nobody else", () => {
    expect(maySubscribe(shopper, "order:order-1")).toBe(true);
    expect(maySubscribe(shopper, "order:order-2")).toBe(false);
    expect(maySubscribe(staff, "order:order-2")).toBe(true);
    expect(maySubscribe(ANONYMOUS, "order:order-1")).toBe(false);
  });

  it("gives a cart only to the browser holding its token", () => {
    expect(maySubscribe(shopper, "cart:token-a")).toBe(true);
    expect(maySubscribe(shopper, "cart:token-b")).toBe(false);
    // Staff may see an abandoned cart in the back office, but not by holding
    // its live channel: that would need the token itself.
    expect(maySubscribe(staff, "cart:token-a")).toBe(false);
  });

  it("gives a conversation to its participant and to staff", () => {
    expect(maySubscribe(shopper, "conversation:conv-1")).toBe(true);
    expect(maySubscribe(shopper, "conversation:conv-2")).toBe(false);
    expect(maySubscribe(staff, "conversation:conv-2")).toBe(true);
  });

  it("splits a batch into what was granted and what was refused", () => {
    expect(grantable(shopper, ["variant:v-1", "admin", "order:order-1", "nonsense"])).toEqual({
      granted: [
        { requested: "variant:v-1", concrete: "variant:v-1" },
        { requested: "order:order-1", concrete: "order:order-1" }
      ],
      denied: ["admin", "nonsense"]
    });
  });

  it("resolves the cart alias to the viewer's own token", () => {
    expect(resolveChannel(shopper, SELF_CART_CHANNEL)).toBe("cart:token-a");
    expect(grantable(shopper, [SELF_CART_CHANNEL])).toEqual({
      granted: [{ requested: SELF_CART_CHANNEL, concrete: "cart:token-a" }],
      denied: []
    });
  });

  it("refuses the cart alias to a visitor who has no cart", () => {
    expect(resolveChannel(ANONYMOUS, SELF_CART_CHANNEL)).toBeUndefined();
    expect(grantable(ANONYMOUS, [SELF_CART_CHANNEL]).denied).toEqual([SELF_CART_CHANNEL]);
  });

  it("never lets the alias reach someone else's cart", () => {
    // The alias is the only way in; naming a token directly still needs to be
    // the token this connection carries.
    expect(maySubscribe(shopper, "cart:token-b")).toBe(false);
    expect(resolveChannel(staff, SELF_CART_CHANNEL)).toBeUndefined();
  });
});
