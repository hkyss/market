import { describe, expect, it } from "vitest";
import { allowedTransitions, canTransition, isTerminal, shouldRestock } from "./status";

describe("order status machine", () => {
  it("walks the happy path one step at a time", () => {
    expect(canTransition("pending", "confirmed")).toBe(true);
    expect(canTransition("confirmed", "processing")).toBe(true);
    expect(canTransition("processing", "shipped")).toBe(true);
    expect(canTransition("shipped", "delivered")).toBe(true);
  });

  it("rejects skipping a step", () => {
    expect(canTransition("pending", "shipped")).toBe(false);
    expect(canTransition("pending", "delivered")).toBe(false);
  });

  it("rejects moving backwards", () => {
    expect(canTransition("shipped", "processing")).toBe(false);
    expect(canTransition("delivered", "shipped")).toBe(false);
  });

  it("allows cancellation up to and including shipped", () => {
    for (const status of ["pending", "confirmed", "processing", "shipped"] as const) {
      expect(canTransition(status, "cancelled")).toBe(true);
    }
    expect(canTransition("delivered", "cancelled")).toBe(false);
  });

  it("only refunds a delivered order", () => {
    expect(canTransition("delivered", "refunded")).toBe(true);
    expect(canTransition("pending", "refunded")).toBe(false);
  });

  it("treats cancelled and refunded as terminal", () => {
    expect(isTerminal("cancelled")).toBe(true);
    expect(isTerminal("refunded")).toBe(true);
    expect(isTerminal("delivered")).toBe(false);
  });

  it("restocks only when the goods never left", () => {
    expect(shouldRestock("pending", "cancelled")).toBe(true);
    expect(shouldRestock("processing", "cancelled")).toBe(true);
    expect(shouldRestock("shipped", "cancelled")).toBe(false);
    expect(shouldRestock("delivered", "refunded")).toBe(false);
  });

  it("offers exactly the moves the machine permits", () => {
    expect(allowedTransitions("pending")).toEqual(["confirmed", "cancelled"]);
    expect(allowedTransitions("cancelled")).toEqual([]);
  });
});
