# Store Order Metrics

> **[Open the live merchant analytics dashboard](https://task1-zero.vercel.app)**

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

Run this in Windows PowerShell to query the deployed dashboard:

```powershell
$body = @{ messages = @(@{ role = 'user'; content = 'Which jackets came back the most last week?' }) } | ConvertTo-Json -Depth 5 -Compress
$response = Invoke-WebRequest -Uri 'https://task1-zero.vercel.app/api/chat' -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 180 -UseBasicParsing
$response.Content
```

### Captured output

Selected tool-result events and the assistant takeaway from a successful live
request made to `https://task1-zero.vercel.app/api/chat` with the question above.
The tool-result JSON is copied from the response; the takeaway is the exact
sentence assembled from its streamed text deltas.

```text
HTTP 200

event: tool_result
data: {"id":"call_e9b0ab2e147944c5a01696e4","name":"resolve_date_range","result":{"startDate":"2025-10-20","endDate":"2025-10-26","isPartialPeriod":false}}

event: tool_result
data: {"id":"call-e6f4ff92-af3f-4adc-9fd4-e6fd1aa903ef","name":"get_returned_products","result":{"startDate":"2025-10-20","endDate":"2025-10-26","products":[{"productId":"P-1001","productName":"Alpine Down Parka","unitsReturned":3,"refundedAmount":657},{"productId":"P-1002","productName":"Northridge Insulated Jacket","unitsReturned":1,"refundedAmount":135.15}],"isPartialPeriod":false}}

Assistant takeaway: **The Alpine Down Parka came back the most last week, with 3 units returned.**
```
