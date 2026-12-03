import { describe, expect, it } from "vitest";
import { getTrialWindow, notePlans, TRIAL_MINUTES } from "./types";

describe("Fruit Science notes access rules", () => {
  it("keeps the single preview at 15 minutes", () => {
    expect(TRIAL_MINUTES).toBe(15);
  });

  it("keeps monthly membership at ₹199", () => {
    expect(notePlans.find((plan) => plan.id === "monthly")?.price).toBe(199);
  });

  it("keeps annual membership at ₹1,999 for 12 months", () => {
    const annual = notePlans.find((plan) => plan.id === "annual");
    expect(annual?.price).toBe(1999);
    expect(annual?.period).toBe("12 months");
  });

  it("expires the trial at exactly 15 minutes and never makes a stored trial available again", () => {
    const start = "2026-01-01T00:00:00.000Z";
    const startMs = Date.parse(start);

    expect(getTrialWindow(null, startMs)).toEqual({ status: "available" });
    expect(getTrialWindow(start, startMs + 14 * 60_000)).toEqual({
      status: "active",
      endsAt: "2026-01-01T00:15:00.000Z",
    });
    expect(getTrialWindow(start, startMs + 15 * 60_000)).toEqual({ status: "used" });
    expect(getTrialWindow(start, startMs + 24 * 60 * 60_000)).toEqual({ status: "used" });
  });
});