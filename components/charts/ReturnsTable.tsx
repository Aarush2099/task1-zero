import type { ReturnedProductsMetric } from "@/lib/metrics";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function ReturnsTable({
  startDate,
  endDate,
  products,
}: ReturnedProductsMetric) {
  return (
    <section className="chart-card" aria-label="Returned products">
      <div className="chart-heading">
        <div>
          <h3>Returned products</h3>
          <p className="chart-period">{startDate} – {endDate}</p>
        </div>
      </div>
      {products.length === 0 ? (
        <p className="chart-empty">No product returns were recorded for this period.</p>
      ) : (
        <div className="table-scroll">
          <table className="returns-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Units returned</th>
                <th scope="col">Refunded amount</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.productId}>
                  <th scope="row">{product.productName}</th>
                  <td>{product.unitsReturned.toLocaleString("en-US")}</td>
                  <td>{money.format(product.refundedAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
