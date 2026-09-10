"use client";

import { Area, AreaChart } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

export function Sparkline({ data }: { data: number[] }) {
  const series = data.map((value, index) => ({ index, value }));
  return (
    <SizedChart className="h-16 w-full">
      {({ width, height }) => (
        <AreaChart
          width={width}
          height={height}
          data={series}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke="#22d3ee"
            strokeWidth={2}
            fill="url(#spark)"
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </SizedChart>
  );
}
