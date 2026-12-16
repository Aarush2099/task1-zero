import { describe, expect, it } from "vitest";
import { loadOrders } from "../lib/orders";
import {
  getNetRevenue,
  getOrderSummary,
  getRepeatCustomerShare,
  getRepeatCustomerShareSeries,
  getReturnedProducts,
  getTopSellingProducts,
} from "../lib/metrics";

describe("CSV order loader", () => {
  it("parses typed values and optional return fields from data/orders.csv", () => {
    const orders = loadOrders();

    expect(orders).toHaveLength(28);
    expect(orders[0]).toMatchObject({
      orderId: "#1047",
      orderDate: new Date("2025-05-06T00:00:00.000Z"),
      isRepeatCustomer: false,
      quantity: 2,
      returned: false,
      returnDate: null,
      refundAmount: 0,
    });
    expect(orders.find((order) => order.lineItemId === "LI-500209")).toMatchObject({
      returned: true,
      returnDate: new Date("2025-07-08T00:00:00.000Z"),
      refundAmount: 94,
    });
  });
});

describe("order metrics", () => {
  it("calculates net revenue after discounts and refunds for order dates", () => {
    expect(getNetRevenue("2025-05-01", "2025-10-31")).toEqual({
      startDate: "2025-05-01",
      endDate: "2025-10-31",
      netRevenue: 1981.41,
    });
  });

  it("filters returned products by return date and groups units and refunds", () => {
    expect(getReturnedProducts("2025-10-06", "2025-10-06")).toEqual({
      startDate: "2025-10-06",
      endDate: "2025-10-06",
      products: [
        {
          productId: "P-1002",
          productName: "Northridge Insulated Jacket",
          unitsReturned: 1,
          refundedAmount: 128.79,
        },
      ],
    });
  });

  it("filters returned products by the CSV product category", () => {
    expect(getReturnedProducts("2025-10-01", "2025-10-26", "outerwear").products).toEqual([
      {
        productId: "P-1001",
        productName: "Alpine Down Parka",
        unitsReturned: 3,
        refundedAmount: 657,
      },
      {
        productId: "P-1002",
        productName: "Northridge Insulated Jacket",
        unitsReturned: 2,
        refundedAmount: 263.94,
      },
    ]);
  });

  it("ranks products by units sold then net revenue", () => {
    expect(getTopSellingProducts("2025-05-01", "2025-10-31").products).toEqual([
      {
        productId: "P-1008",
        productName: "Selvedge Slim Jeans",
        unitsSold: 4,
        netRevenue: 436.6,
      },
      {
        productId: "P-1002",
        productName: "Northridge Insulated Jacket",
        unitsSold: 4,
        netRevenue: 332.31,
      },
      {
        productId: "P-1001",
        productName: "Alpine Down Parka",
        unitsSold: 4,
        netRevenue: 197.1,
      },
      {
        productId: "P-1010",
        productName: "Wool Beanie",
        unitsSold: 4,
        netRevenue: 96,
      },
      {
        productId: "P-1006",
        productName: "Organic Cotton Tee",
        unitsSold: 4,
        netRevenue: 84,
      },
    ]);
  });

  it("deduplicates customer IDs for repeat-customer share", () => {
    expect(getRepeatCustomerShare("2025-05-01", "2025-10-31")).toEqual({
      startDate: "2025-05-01",
      endDate: "2025-10-31",
      numerator: 7,
      denominator: 18,
      percentage: 38.89,
    });
  });

  it("returns chronological monthly repeat-customer points within the requested range", () => {
    const series = getRepeatCustomerShareSeries("2025-06-15", "2025-08-10");

    expect(series).toMatchObject({
      startDate: "2025-06-15",
      endDate: "2025-08-10",
    });
    expect(series.points.map(({ startDate, endDate }) => [startDate, endDate])).toEqual([
      ["2025-06-15", "2025-06-30"],
      ["2025-07-01", "2025-07-31"],
      ["2025-08-01", "2025-08-10"],
    ]);
  });

  it("counts unique orders and computes average net order value", () => {
    expect(getOrderSummary("2025-05-01", "2025-10-31")).toEqual({
      startDate: "2025-05-01",
      endDate: "2025-10-31",
      orderCount: 20,
      averageOrderValue: 99.07,
    });
  });

  it("returns empty results and zero AOV for a period with no orders", () => {
    const range = ["2025-01-01", "2025-01-31"] as const;

    expect(getTopSellingProducts(...range).products).toEqual([]);
    expect(getRepeatCustomerShare(...range)).toMatchObject({
      numerator: 0,
      denominator: 0,
      percentage: 0,
    });
    expect(getOrderSummary(...range)).toMatchObject({
      orderCount: 0,
      averageOrderValue: 0,
    });
  });
});
