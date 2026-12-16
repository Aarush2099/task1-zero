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
- `getRepeatCustomerShareSeries(startDate, endDate)` returns one repeat-customer
  share point per calendar month, clipped to the requested inclusive range, for
  customer trend questions.

## Chart Choices

- **Net revenue and order summary — metrics card:** pairs headline totals and
  AOV for the exact date range, with a badge for partial periods.
- **Top-selling products — bar:** compares product units sold and net revenue
  side by side, with labeled axes and tooltips.
- **Returned products — table:** makes each product's returned units and
  refunded amount easy to scan and compare.
- **Repeat-customer share — line:** shows monthly share points together so
  merchants can see whether the trend is growing over time.

## Development

Requires Node.js 20.9 or newer and npm.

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

### OpenRouter chat setup

Copy `.env.example` to `.env.local` and add your OpenRouter API key to the local
file. `.env.local` is ignored by Git; do not commit or share it.

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

## Model Choice & Live Route Verification

The chat route uses the exact OpenRouter model ID `openrouter/free`. This free
models router selects a free model that supports the request's required
capabilities, including tool calling. See the
[OpenRouter Free Models Router documentation](https://openrouter.ai/docs/guides/routing/routers/free-router).

Start the app with `npm run dev`, then run this in Windows PowerShell:

```powershell
'{"messages":[{"role":"user","content":"Which jackets came back last week?"}]}' | curl.exe --no-buffer --request POST "http://localhost:3000/api/chat" --header "Content-Type: application/json" --data-binary "@-"
```

### Captured output

The output below is the exact result provided for the request. It is an error
response, not a successful metrics answer; no tool calls or metric values were
returned.

```json
{"error":"Expected property name or '}' in JSON at position 1 (line 1 column 2)"}
```
