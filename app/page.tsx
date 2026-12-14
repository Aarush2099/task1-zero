import { getNetRevenue, getOrderSummary } from "@/lib/metrics";
import Chat from "./Chat";

const startDate = "2025-05-01";
const endDate = "2025-10-31";

export default function Home() {
  const revenue = getNetRevenue(startDate, endDate);
  const summary = getOrderSummary(startDate, endDate);
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });

  return (
    <main>
      <p className="muted">Store order history · May–October 2025</p>
      <h1>Store Order Metrics</h1>
      <p className="muted">
        A small metrics layer for order revenue, product performance, returns,
        and customer activity.
      </p>
      <section className="summary" aria-label="Order summary">
        <article className="card">
          <p>Net revenue</p>
          <strong>{money.format(revenue.netRevenue)}</strong>
        </article>
        <article className="card">
          <p>Orders</p>
          <strong>{summary.orderCount}</strong>
        </article>
        <article className="card">
          <p>Average order value</p>
          <strong>{money.format(summary.averageOrderValue)}</strong>
        </article>
      </section>
      <Chat />
    </main>
  );
}
