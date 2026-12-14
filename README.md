# Store Order Metrics

Next.js (App Router, TypeScript) project with a typed metrics layer over the
Shopify order history in [`data/orders.csv`](./data/orders.csv). The CSV stores
one row per order line. Dates are parsed as UTC dates, numeric columns as
numbers, and `true`/`false` values as booleans. Missing return dates and reasons
are represented as `null`; missing refund amounts are treated as zero.

## Metrics

Every metric uses inclusive `YYYY-MM-DD` boundaries.

- `resolveDateRange(phrase, referenceDate)` in `lib/dateRanges.ts` resolves
  `last week`, `this month`, and `last month`. The result includes `startDate`,
  `endDate`, and whether the period is partial.
- `getNetRevenue(startDate, endDate)` in `lib/metrics.ts` sums each order
  line's `line_total` less its `refund_amount`; the date filter uses `order_date`.
- `getReturnedProducts(startDate, endDate, category?)` filters returned line
  items by inclusive `return_date` and groups them by product, including units
  returned and refunded amount. An optional category is matched
  case-insensitively against `product_category` (this dataset uses `Outerwear`
  for its jacket products).
- `getTopSellingProducts(startDate, endDate, limit = 5)` groups order lines by
  product over `order_date`, ranks by units sold and then net revenue, and
  returns both values for each product.
- `getRepeatCustomerShare(startDate, endDate)` returns the distinct repeat
  customer count (`numerator`), distinct customer count (`denominator`), and
  percentage. Customer IDs are deduplicated across order lines and orders.
- `getOrderSummary(startDate, endDate)` returns distinct order count and
  average order value, calculated as net revenue divided by distinct orders.

## Development

```sh
npm install
npm run dev
```

Run the test suite, typecheck, and linter with:

```sh
npm test
npm run typecheck
npm run lint
```
