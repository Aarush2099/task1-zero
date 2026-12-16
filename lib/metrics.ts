import { loadOrders, type OrderLine } from "./orders";

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface RevenueMetric extends DateRange {
  netRevenue: number;
}

export interface ReturnedProduct {
  productId: string;
  productName: string;
  unitsReturned: number;
  refundedAmount: number;
}

export interface ReturnedProductsMetric extends DateRange {
  products: ReturnedProduct[];
}

export interface TopSellingProduct {
  productId: string;
  productName: string;
  unitsSold: number;
  netRevenue: number;
}

export interface TopSellingProductsMetric extends DateRange {
  products: TopSellingProduct[];
}

export interface RepeatCustomerShareMetric extends DateRange {
  numerator: number;
  denominator: number;
  percentage: number;
}

export interface RepeatCustomerShareSeriesMetric extends DateRange {
  points: RepeatCustomerShareMetric[];
}

export interface OrderSummaryMetric extends DateRange {
  orderCount: number;
  averageOrderValue: number;
}

function parseDateKey(value: string, name: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`${name} must be a valid YYYY-MM-DD date`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new RangeError(`${name} must be a valid YYYY-MM-DD date`);
  }
  return value;
}

function getRange(startDate: string, endDate: string): DateRange {
  const start = parseDateKey(startDate, "startDate");
  const end = parseDateKey(endDate, "endDate");
  if (start > end) {
    throw new RangeError("startDate must be on or before endDate");
  }
  return { startDate: start, endDate: end };
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isWithinRange(date: Date, range: DateRange): boolean {
  const key = dateKey(date);
  return key >= range.startDate && key <= range.endDate;
}

function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function orderLinesInRange(
  orders: readonly OrderLine[],
  range: DateRange,
): OrderLine[] {
  return orders.filter((order) => isWithinRange(order.orderDate, range));
}

export function getNetRevenue(
  startDate: string,
  endDate: string,
): RevenueMetric {
  const range = getRange(startDate, endDate);
  const netRevenue = orderLinesInRange(loadOrders(), range).reduce(
    (total, line) => total + line.lineTotal - line.refundAmount,
    0,
  );
  return { ...range, netRevenue: roundCurrency(netRevenue) };
}

export function getReturnedProducts(
  startDate: string,
  endDate: string,
  category?: string,
): ReturnedProductsMetric {
  const range = getRange(startDate, endDate);
  const normalizedCategory = category?.trim().toLowerCase();
  const products = new Map<
    string,
    { productId: string; productName: string; unitsReturned: number; refundedAmount: number }
  >();

  for (const line of loadOrders()) {
    if (!line.returned || !line.returnDate || !isWithinRange(line.returnDate, range)) {
      continue;
    }
    if (
      normalizedCategory &&
      !line.productCategory.toLowerCase().includes(normalizedCategory)
    ) {
      continue;
    }

    const product = products.get(line.productId) ?? {
      productId: line.productId,
      productName: line.productTitle,
      unitsReturned: 0,
      refundedAmount: 0,
    };
    product.unitsReturned += line.quantity;
    product.refundedAmount += line.refundAmount;
    products.set(line.productId, product);
  }

  return {
    ...range,
    products: [...products.values()]
      .map((product) => ({
        ...product,
        refundedAmount: roundCurrency(product.refundedAmount),
      }))
      .sort((left, right) => left.productName.localeCompare(right.productName)),
  };
}

export function getTopSellingProducts(
  startDate: string,
  endDate: string,
  limit = 5,
): TopSellingProductsMetric {
  const range = getRange(startDate, endDate);
  if (!Number.isInteger(limit) || limit < 0) {
    throw new RangeError("limit must be a non-negative integer");
  }

  const products = new Map<
    string,
    { productId: string; productName: string; unitsSold: number; netRevenue: number }
  >();
  for (const line of orderLinesInRange(loadOrders(), range)) {
    const product = products.get(line.productId) ?? {
      productId: line.productId,
      productName: line.productTitle,
      unitsSold: 0,
      netRevenue: 0,
    };
    product.unitsSold += line.quantity;
    product.netRevenue += line.lineTotal - line.refundAmount;
    products.set(line.productId, product);
  }

  return {
    ...range,
    products: [...products.values()]
      .map((product) => ({
        ...product,
        netRevenue: roundCurrency(product.netRevenue),
      }))
      .sort(
        (left, right) =>
          right.unitsSold - left.unitsSold ||
          right.netRevenue - left.netRevenue ||
          left.productName.localeCompare(right.productName),
      )
      .slice(0, limit),
  };
}

export function getRepeatCustomerShare(
  startDate: string,
  endDate: string,
): RepeatCustomerShareMetric {
  const range = getRange(startDate, endDate);
  const orders = orderLinesInRange(loadOrders(), range);
  const customerIds = new Set(orders.map((line) => line.customerId));
  const repeatCustomerIds = new Set(
    orders
      .filter((line) => line.isRepeatCustomer)
      .map((line) => line.customerId),
  );
  const denominator = customerIds.size;
  const numerator = repeatCustomerIds.size;

  return {
    ...range,
    numerator,
    denominator,
    percentage:
      denominator === 0
        ? 0
        : Math.round((numerator / denominator) * 10000) / 100,
  };
}

export function getRepeatCustomerShareSeries(
  startDate: string,
  endDate: string,
): RepeatCustomerShareSeriesMetric {
  const range = getRange(startDate, endDate);
  const points: RepeatCustomerShareMetric[] = [];
  let monthStart = new Date(`${range.startDate}T00:00:00.000Z`);
  const rangeEnd = new Date(`${range.endDate}T00:00:00.000Z`);

  while (monthStart <= rangeEnd) {
    const monthEnd = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0),
    );
    const pointStart = dateKey(monthStart);
    const pointEnd = dateKey(monthEnd < rangeEnd ? monthEnd : rangeEnd);
    points.push(getRepeatCustomerShare(pointStart, pointEnd));
    monthStart = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1),
    );
  }

  return { ...range, points };
}

export function getOrderSummary(
  startDate: string,
  endDate: string,
): OrderSummaryMetric {
  const range = getRange(startDate, endDate);
  const orders = orderLinesInRange(loadOrders(), range);
  const orderIds = new Set(orders.map((line) => line.orderId));
  const netRevenue = orders.reduce(
    (total, line) => total + line.lineTotal - line.refundAmount,
    0,
  );
  const orderCount = orderIds.size;

  return {
    ...range,
    orderCount,
    averageOrderValue:
      orderCount === 0 ? 0 : roundCurrency(netRevenue / orderCount),
  };
}
