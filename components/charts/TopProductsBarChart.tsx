"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TopSellingProductsMetric } from "@/lib/metrics";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default function TopProductsBarChart({
  startDate,
  endDate,
  products,
}: TopSellingProductsMetric) {
  return (
    <section className="chart-card" aria-label="Top-selling products">
      <div className="chart-heading">
        <div>
          <h3>Top-selling products</h3>
          <p className="chart-period">{startDate} – {endDate}</p>
        </div>
      </div>
      {products.length === 0 ? (
        <p className="chart-empty">No product sales were recorded for this period.</p>
      ) : (
        <div className="chart-frame">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={products} margin={{ top: 12, right: 24, bottom: 36, left: 18 }}>
              <CartesianGrid stroke="#e8edf4" vertical={false} />
              <XAxis
                dataKey="productName"
                interval={0}
                angle={-18}
                textAnchor="end"
                height={68}
                tick={{ fill: "#64748b", fontSize: 11 }}
                label={{ value: "Product", position: "insideBottom", offset: -18 }}
              />
              <YAxis
                yAxisId="units"
                allowDecimals={false}
                tick={{ fill: "#64748b", fontSize: 11 }}
                label={{ value: "Units sold", angle: -90, position: "insideLeft" }}
              />
              <YAxis
                yAxisId="revenue"
                orientation="right"
                tickFormatter={(value: number) => money.format(value)}
                tick={{ fill: "#64748b", fontSize: 11 }}
                label={{ value: "Net revenue (USD)", angle: 90, position: "insideRight" }}
              />
              <Tooltip
                formatter={(value, name) => [
                  name === "netRevenue" ? money.format(Number(value)) : value,
                  name === "netRevenue" ? "Net revenue" : "Units sold",
                ]}
              />
              <Legend formatter={(value) => value === "netRevenue" ? "Net revenue" : "Units sold"} />
              <Bar yAxisId="units" dataKey="unitsSold" fill="#4669d8" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="revenue" dataKey="netRevenue" fill="#39a58c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
