import { describe, expect, it } from "vitest";
import { resolveDateRange } from "../lib/dateRanges";

const referenceDate = new Date(2025, 9, 27);

describe("resolveDateRange", () => {
  it("resolves the most recent completed Monday-Sunday week", () => {
    expect(resolveDateRange("last week", referenceDate)).toEqual({
      startDate: "2025-10-20",
      endDate: "2025-10-26",
      isPartialPeriod: false,
    });
  });

  it("resolves this month through the reference date as month-to-date", () => {
    expect(resolveDateRange("this month", referenceDate)).toEqual({
      startDate: "2025-10-01",
      endDate: "2025-10-27",
      isPartialPeriod: true,
    });
  });

  it("resolves the previous complete calendar month", () => {
    expect(resolveDateRange("last month", referenceDate)).toEqual({
      startDate: "2025-09-01",
      endDate: "2025-09-30",
      isPartialPeriod: false,
    });
  });
});
