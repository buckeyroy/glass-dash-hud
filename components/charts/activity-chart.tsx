"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

const data = [
  { name: "Mon", value: 240 },
  { name: "Tue", value: 380 },
  { name: "Wed", value: 320 },
  { name: "Thu", value: 540 },
  { name: "Fri", value: 460 },
  { name: "Sat", value: 620 },
  { name: "Sun", value: 720 },
];

export function ActivityChart() {
  return (
    <SizedChart className="h-[200px] w-full">
      {({ width, height }) => (
        <AreaChart
          width={width}
          height={height}
          data={data}
          margin={{ top: 8, right: 8, bottom: 0, left: -24 }}
        >
          <defs>
            <linearGradient id="activityGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="activityStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "rgba(255,255,255,0.35)", fontSize: 11 }}
          />
          <Tooltip
            contentStyle={{
              background: "rgba(15, 23, 42, 0.85)",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "12px",
              color: "#fff",
              fontSize: "12px",
              backdropFilter: "blur(12px)",
            }}
            itemStyle={{ color: "#22d3ee" }}
            cursor={{ stroke: "rgba(255,255,255,0.2)", strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="url(#activityStroke)"
            strokeWidth={3}
            fill="url(#activityGradient)"
            dot={{
              r: 4,
              fill: "#22d3ee",
              stroke: "rgba(255,255,255,0.8)",
              strokeWidth: 2,
            }}
            activeDot={{ r: 6, fill: "#fff" }}
          />
        </AreaChart>
      )}
    </SizedChart>
  );
}
