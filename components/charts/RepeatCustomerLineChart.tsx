"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RepeatCustomerShareMetric } from "@/lib/metrics";

function monthLabel(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

export default function RepeatCustomerLineChart({
  points,
}: {
  points: RepeatCustomerShareMetric[];
}) {
  const startDate = points[0]?.startDate ?? "";
  const endDate = points[points.length - 1]?.endDate ?? "";
  const data = points.map((point) => ({
    ...point,
    label: monthLabel(point.startDate),
  }));

  return (
    <section className="chart-card" aria-label="Repeat-customer share trend">
      <div className="chart-heading">
        <div>
          <h3>Repeat-customer share</h3>
          <p className="chart-period">{startDate} – {endDate}</p>
        </div>
      </div>
      <div className="chart-frame">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 12, right: 24, bottom: 8, left: 8 }}>
            <CartesianGrid stroke="#e8edf4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "#64748b", fontSize: 12 }}
              label={{ value: "Month", position: "insideBottom", offset: -4 }}
            />
            <YAxis
              domain={[0, 100]}
              tickFormatter={(value: number) => `${value}%`}
              tick={{ fill: "#64748b", fontSize: 12 }}
              label={{ value: "Repeat customers", angle: -90, position: "insideLeft" }}
            />
            <Tooltip
              formatter={(value) => [`${Number(value).toFixed(2)}%`, "Repeat customers"]}
              labelFormatter={(label) => String(label)}
            />
            <Line
              type="monotone"
              dataKey="percentage"
              stroke="#4669d8"
              strokeWidth={3}
              dot={{ r: 4, fill: "#4669d8" }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
