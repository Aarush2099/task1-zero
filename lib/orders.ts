import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";

export interface OrderLine {
  orderId: string;
  lineItemId: string;
  orderDate: Date;
  customerId: string;
  isRepeatCustomer: boolean;
  productId: string;
  productTitle: string;
  productCategory: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
  salesChannel: string;
  fulfillmentStatus: string;
  returned: boolean;
  returnDate: Date | null;
  returnReason: string | null;
  refundAmount: number;
}

const expectedHeaders = [
  "order_id",
  "line_item_id",
  "order_date",
  "customer_id",
  "is_repeat_customer",
  "product_id",
  "product_title",
  "product_category",
  "variant",
  "quantity",
  "unit_price",
  "discount_amount",
  "line_total",
  "sales_channel",
  "fulfillment_status",
  "returned",
  "return_date",
  "return_reason",
  "refund_amount",
];

let cachedOrders: OrderLine[] | undefined;

function requiredText(
  fields: Map<string, string>,
  name: string,
  lineNumber: number,
): string {
  const value = fields.get(name)?.trim();
  if (!value) {
    throw new Error(`Missing ${name} at CSV line ${lineNumber}`);
  }
  return value;
}

function parseDate(value: string, fieldName: string, lineNumber: number): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Invalid ${fieldName} at CSV line ${lineNumber}: ${value}`);
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ${fieldName} at CSV line ${lineNumber}: ${value}`);
  }
  return date;
}

function parseNumber(
  fields: Map<string, string>,
  name: string,
  lineNumber: number,
): number {
  const value = requiredText(fields, name, lineNumber);
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`Invalid ${name} at CSV line ${lineNumber}: ${value}`);
  }
  return number;
}

function parseBoolean(
  fields: Map<string, string>,
  name: string,
  lineNumber: number,
): boolean {
  const value = requiredText(fields, name, lineNumber).toLowerCase();
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`Invalid ${name} at CSV line ${lineNumber}: ${value}`);
}

export function loadOrders(): readonly OrderLine[] {
  if (cachedOrders) return cachedOrders;

  const filePath = path.join(process.cwd(), "data", "orders.csv");
  const contents = readFileSync(filePath, "utf8");
  const records = parse(contents, {
    bom: true,
    skip_empty_lines: true,
    trim: true,
  }) as string[][];

  const [headers, ...rows] = records;
  if (
    !headers ||
    headers.length !== expectedHeaders.length ||
    headers.some((header, index) => header !== expectedHeaders[index])
  ) {
    throw new Error(
      `Unexpected CSV headers in ${filePath}; expected: ${expectedHeaders.join(", ")}`,
    );
  }

  cachedOrders = rows.map((row, index) => {
    const lineNumber = index + 2;
    if (row.length !== headers.length) {
      throw new Error(
        `Expected ${headers.length} columns at CSV line ${lineNumber}, got ${row.length}`,
      );
    }

    const fields = new Map(headers.map((header, column) => [header, row[column]]));
    const returnDateText = fields.get("return_date")?.trim() ?? "";
    const returnReasonText = fields.get("return_reason")?.trim() ?? "";
    const refundText = fields.get("refund_amount")?.trim() ?? "";

    return {
      orderId: requiredText(fields, "order_id", lineNumber),
      lineItemId: requiredText(fields, "line_item_id", lineNumber),
      orderDate: parseDate(
        requiredText(fields, "order_date", lineNumber),
        "order_date",
        lineNumber,
      ),
      customerId: requiredText(fields, "customer_id", lineNumber),
      isRepeatCustomer: parseBoolean(fields, "is_repeat_customer", lineNumber),
      productId: requiredText(fields, "product_id", lineNumber),
      productTitle: requiredText(fields, "product_title", lineNumber),
      productCategory: requiredText(fields, "product_category", lineNumber),
      variant: requiredText(fields, "variant", lineNumber),
      quantity: parseNumber(fields, "quantity", lineNumber),
      unitPrice: parseNumber(fields, "unit_price", lineNumber),
      discountAmount: parseNumber(fields, "discount_amount", lineNumber),
      lineTotal: parseNumber(fields, "line_total", lineNumber),
      salesChannel: requiredText(fields, "sales_channel", lineNumber),
      fulfillmentStatus: requiredText(fields, "fulfillment_status", lineNumber),
      returned: parseBoolean(fields, "returned", lineNumber),
      returnDate: returnDateText
        ? parseDate(returnDateText, "return_date", lineNumber)
        : null,
      returnReason: returnReasonText || null,
      refundAmount: refundText
        ? parseNumber(fields, "refund_amount", lineNumber)
        : 0,
    };
  });

  return cachedOrders;
}
