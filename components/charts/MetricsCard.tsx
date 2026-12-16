interface MetricsCardProps {
  title?: string;
  startDate: string;
  endDate: string;
  isPartialPeriod?: boolean;
  netRevenue?: number;
  orderCount?: number;
  averageOrderValue?: number;
  repeatCustomerShare?: {
    numerator: number;
    denominator: number;
    percentage: number;
  };
  showStoreMetrics?: boolean;
  pendingRevenue?: boolean;
  pendingSummary?: boolean;
}

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function MetricsCard({
  title,
  startDate,
  endDate,
  isPartialPeriod = false,
  netRevenue,
  orderCount,
  averageOrderValue,
  repeatCustomerShare,
  showStoreMetrics = true,
  pendingRevenue = false,
  pendingSummary = false,
}: MetricsCardProps) {
  const heading = title ?? (showStoreMetrics ? "Store metrics" : "Customer metric");

  return (
    <section className="chart-card" aria-label={heading}>
      <div className="chart-heading">
        <div>
          <h3>{heading}</h3>
          <p className="chart-period">{startDate} – {endDate}</p>
        </div>
        {isPartialPeriod && <span className="partial-badge">Partial period</span>}
      </div>
      <div className="metric-tiles">
        {showStoreMetrics && (
          <>
            {pendingRevenue ? (
              <div className="metric-tile metric-tile-loading" aria-label="Loading net revenue">
                <span />
                <span />
              </div>
            ) : (
              <article className="metric-tile">
                <p>Net revenue</p>
                <strong>{netRevenue === undefined ? "—" : money.format(netRevenue)}</strong>
              </article>
            )}
            {pendingSummary ? (
              <>
                <div className="metric-tile metric-tile-loading" aria-label="Loading order count">
                  <span />
                  <span />
                </div>
                <div className="metric-tile metric-tile-loading" aria-label="Loading average order value">
                  <span />
                  <span />
                </div>
              </>
            ) : (
              <>
                <article className="metric-tile">
                  <p>Orders</p>
                  <strong>{orderCount === undefined ? "—" : orderCount.toLocaleString("en-US")}</strong>
                </article>
                <article className="metric-tile">
                  <p>Average order value</p>
                  <strong>{averageOrderValue === undefined ? "—" : money.format(averageOrderValue)}</strong>
                </article>
              </>
            )}
          </>
        )}
        {repeatCustomerShare && (
          <article className="metric-tile">
            <p>Repeat customer share</p>
            <strong>{repeatCustomerShare.percentage.toFixed(2)}%</strong>
            <small>
              {repeatCustomerShare.numerator} of {repeatCustomerShare.denominator} customers
            </small>
          </article>
        )}
      </div>
    </section>
  );
}
