"use client";

import { useId } from "react";
import { Area, AreaChart, YAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

export function Sparkline({
  data,
  color = "#22d3ee",
  domain,
  className = "h-16 w-full",
}: {
  data: number[];
  color?: string;
  domain?: [number, number];
  className?: string;
}) {
  const gradientId = useId().replace(/:/g, "");
  const series = data.map((value, index) => ({ index, value }));
  return (
    <SizedChart className={className}>
      {({ width, height }) => (
        <AreaChart
          width={width}
          height={height}
          data={series}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.45} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {domain ? (
            <YAxis hide domain={domain} width={0} />
          ) : null}
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </SizedChart>
  );
}
