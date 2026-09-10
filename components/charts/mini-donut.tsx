"use client";

import { PieChart, Pie, Cell } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

const data = [
  { name: "Completed", value: 72, color: "#22d3ee" },
  { name: "Remaining", value: 28, color: "rgba(255,255,255,0.12)" },
];

export function MiniDonut() {
  return (
    <SizedChart className="h-16 w-16">
      {({ width, height }) => (
        <PieChart width={width} height={height}>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius="60%"
            outerRadius="100%"
            paddingAngle={2}
            dataKey="value"
            stroke="none"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
        </PieChart>
      )}
    </SizedChart>
  );
}
