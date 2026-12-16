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
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <p className="eyebrow">Merchant analytics · May–October 2025</p>
        <h1>Your store, in focus.</h1>
        <p className="dashboard-intro">
          Explore sales, product returns, and customer behavior. Ask a question
          below to get a chart grounded in your order history.
        </p>
      </header>

      <section aria-labelledby="overview-heading">
        <div className="overview-heading">
          <h2 id="overview-heading">Store overview</h2>
          <p>May 1 – October 31, 2025</p>
        </div>
        <div className="summary">
          <article className="card">
            <p>Net revenue</p>
            <strong>{money.format(revenue.netRevenue)}</strong>
          </article>
          <article className="card">
            <p>Orders</p>
            <strong>{summary.orderCount.toLocaleString("en-US")}</strong>
          </article>
          <article className="card">
            <p>Average order value</p>
            <strong>{money.format(summary.averageOrderValue)}</strong>
          </article>
        </div>
      </section>

      <Chat />
    </main>
  );
}
