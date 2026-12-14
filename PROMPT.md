# Prompt for Store Order Metrics

Use the typed order-line data in `data/orders.csv` to implement and maintain
merchant-facing metrics in `lib/metrics.ts`. Keep each metric as a named,
typed function with inclusive `YYYY-MM-DD` start and end dates, validate date
inputs, and follow the existing metric result shapes and rounding conventions.

For natural-language periods, use `resolveDateRange(phrase, referenceDate)` from
`lib/dateRanges.ts` to resolve `last week`, `this month`, and `last month`.
Pass its `startDate` and `endDate` to the metric; do not duplicate period
calculation logic in the metrics.

Implement these merchant questions:

| Merchant question | Function | Date column | Refund handling |
| --- | --- | --- | --- |
| How much net revenue did we make? | `getNetRevenue(startDate, endDate)` | `order_date` | Sum `line_total - refund_amount` for each matching line. Missing refund amounts are zero. |
| Which products were returned, how many units were returned, and how much was refunded? | `getReturnedProducts(startDate, endDate, category?)` | `return_date` | Include only lines with `returned` set to true and a return date in range. Sum `quantity` for units and `refund_amount` for refunded amount. An optional category filters `product_category` case-insensitively. |
| What are our top-selling products? | `getTopSellingProducts(startDate, endDate, limit = 5)` | `order_date` | Rank by units sold, then net revenue (`line_total - refund_amount`). Report both units and net revenue; refunds reduce revenue, not units sold. |
| What share of customers are repeat customers? | `getRepeatCustomerShare(startDate, endDate)` | `order_date` | Refund amounts do not affect customer counts. Count distinct customers in range and distinct customers whose `is_repeat_customer` flag is true; return numerator, denominator, and percentage. |
| How many orders did we receive, and what was the average order value? | `getOrderSummary(startDate, endDate)` | `order_date` | Count distinct orders. Compute average order value from net revenue (`line_total - refund_amount`) divided by distinct orders. |

Use the existing typed fields from `lib/orders.ts` rather than reading or
re-parsing the CSV inside metric functions. Preserve the current behavior for
empty periods, stable sorting, optional filters, and invalid inputs. When adding
a metric, document its merchant question, function name, date column, and
refund treatment here, and add focused tests in `tests/metrics.test.ts`.
