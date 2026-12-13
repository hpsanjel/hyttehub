import { describe, it, expect } from "vitest";
import {
  calculateBalancesAndSettlements,
  calculateEqualSplit,
  calculatePercentageSplit,
  formatCurrency,
  parseToMinorUnits,
  validateCustomSplit,
} from "@/lib/utils/money";
import {
  formatDateOnly,
  formatTimestamp,
  getCountdownDays,
  getTripDateRange,
  parseDateOnly,
} from "@/lib/utils/dates";
import { sanitizeAuditPayload } from "@/lib/audit";
import { scaleMealIngredients } from "@/lib/services/food-service";
import { validateUploadMetadata } from "@/lib/cloudinary";

describe("Monetary & Settlement Calculations", () => {
  it("parses decimal strings safely into minor units", () => {
    expect(parseToMinorUnits("1000")).toBe(100000);
    expect(parseToMinorUnits("125.50")).toBe(12550);
    expect(parseToMinorUnits("125,50")).toBe(12550);
    expect(parseToMinorUnits("0.05")).toBe(5);
    expect(() => parseToMinorUnits("12.345")).toThrow();
    expect(() => parseToMinorUnits("abc")).toThrow();
  });

  it("splits amounts equally without losing øre", () => {
    const splits = calculateEqualSplit(100000, ["a", "b", "c"]);
    expect(splits).toEqual([
      { userId: "a", amountMinor: 33334 },
      { userId: "b", amountMinor: 33333 },
      { userId: "c", amountMinor: 33333 },
    ]);
    expect(splits.reduce((s, x) => s + x.amountMinor, 0)).toBe(100000);
  });

  it("splits percentages using largest-remainder integer rounding", () => {
    const splits = calculatePercentageSplit(10000, [
      { userId: "a", percentage: 33.33 },
      { userId: "b", percentage: 33.33 },
      { userId: "c", percentage: 33.34 },
    ]);
    expect(splits.reduce((s, x) => s + x.amountMinor, 0)).toBe(10000);
    expect(() =>
      calculatePercentageSplit(10000, [
        { userId: "a", percentage: 50 },
        { userId: "b", percentage: 40 },
      ])
    ).toThrow("100%");
  });

  it("validates custom splits strictly equal total", () => {
    expect(() =>
      validateCustomSplit(5000, [
        { userId: "a", amountMinor: 2000 },
        { userId: "b", amountMinor: 2500 },
      ])
    ).toThrow();
  });

  it("calculates balances and minimal debt settlements accurately", () => {
    // Person A pays 1000 NOK for 3 people (A, B, C)
    const splits = calculateEqualSplit(100000, ["A", "B", "C"]);
    const { balances, suggestions } = calculateBalancesAndSettlements(
      ["A", "B", "C"],
      [
        {
          currency: "NOK",
          paidBy: "A",
          amountMinor: 100000,
          splits,
        },
      ],
      [],
      "NOK"
    );

    const aBal = balances.find((b) => b.userId === "A");
    expect(aBal?.netBalanceMinor).toBe(66666);
    expect(suggestions).toEqual([
      { fromUserId: "B", toUserId: "A", amountMinor: 33333 },
      { fromUserId: "C", toUserId: "A", amountMinor: 33333 },
    ]);

    // Recording a settlement reduces outstanding debt without altering expenses
    const settled = calculateBalancesAndSettlements(
      ["A", "B", "C"],
      [{ currency: "NOK", paidBy: "A", amountMinor: 100000, splits }],
      [{ currency: "NOK", fromUserId: "B", toUserId: "A", amountMinor: 33333 }],
      "NOK"
    );
    expect(settled.suggestions).toEqual([
      { fromUserId: "C", toUserId: "A", amountMinor: 33333 },
    ]);
  });

  it("rejects silently mixing different currencies", () => {
    expect(() =>
      calculateBalancesAndSettlements(
        ["A", "B"],
        [
          {
            currency: "EUR",
            paidBy: "A",
            amountMinor: 1000,
            splits: [{ userId: "B", amountMinor: 1000 }],
          },
        ],
        [],
        "NOK"
      )
    ).toThrow("Cannot combine currencies");
  });

  it("formats NOK currency cleanly", () => {
    expect(formatCurrency(125050, "NOK")).toBe("1 250.50 NOK");
  });
});

describe("Dates, Scaling, Upload Validation & Audit Sanitization", () => {
  it("handles date-only values without timezone off-by-one", () => {
    const parsed = parseDateOnly("2027-03-25");
    expect(formatDateOnly(parsed)).toBe("25.03.2027");
    expect(getTripDateRange("2027-03-25", "2027-03-27")).toEqual([
      "2027-03-25",
      "2027-03-26",
      "2027-03-27",
    ]);
  });

  it("formats UTC timestamps in Europe/Oslo 24-hour format", () => {
    const utcDate = new Date("2027-01-15T12:30:00.000Z");
    expect(formatTimestamp(utcDate, "Europe/Oslo")).toBe("15.01.2027 13:30");
  });

  it("computes trip countdown days accurately", () => {
    const now = new Date("2027-03-20T22:00:00.000Z");
    expect(getCountdownDays("2027-03-25", now)).toBe(5);
  });

  it("scales meal ingredients proportionally with servings", () => {
    const scaled = scaleMealIngredients(
      [{ name: "Potatoes", quantity: 1.2, unit: "kg" }],
      4,
      6
    );
    expect(scaled[0].quantity).toBe(1.8);
  });

  it("validates upload MIME type and size limits", () => {
    expect(() => validateUploadMetadata("image/jpeg", 500_000)).not.toThrow();
    expect(() => validateUploadMetadata("application/pdf", 1_000_000)).not.toThrow();
    expect(() => validateUploadMetadata("text/html", 1000)).toThrow();
    expect(() => validateUploadMetadata("image/png", 20 * 1024 * 1024)).toThrow();
  });

  it("redacts sensitive authentication fields from audit metadata", () => {
    const sanitized = sanitizeAuditPayload({
      name: "Astrid",
      passwordHash: "secret-hash",
      nested: { token: "abc123", role: "owner" },
    });
    expect(sanitized).toEqual({
      name: "Astrid",
      passwordHash: "[REDACTED]",
      nested: { token: "[REDACTED]", role: "owner" },
    });
  });
});
