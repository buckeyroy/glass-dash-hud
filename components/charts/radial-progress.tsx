"use client";

import { RadialBarChart, RadialBar, PolarAngleAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

const data = [{ name: "Progress", value: 90, fill: "#d946ef" }];

export function RadialProgress() {
  return (
    <div className="relative h-[200px] w-full">
      <SizedChart className="h-full w-full">
        {({ width, height }) => (
          <RadialBarChart
            width={width}
            height={height}
            cx="50%"
            cy="50%"
            innerRadius="70%"
            outerRadius="100%"
            barSize={14}
            data={data}
            startAngle={90}
            endAngle={-270}
          >
            <defs>
              <linearGradient id="radialGradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#d946ef" />
              </linearGradient>
            </defs>
            <PolarAngleAxis
              type="number"
              domain={[0, 100]}
              tick={false}
              axisLine={false}
            />
            <RadialBar
              background={{ fill: "rgba(255,255,255,0.08)" }}
              dataKey="value"
              fill="url(#radialGradient)"
              cornerRadius={10}
            />
          </RadialBarChart>
        )}
      </SizedChart>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold text-white">90%</span>
        <span className="text-xs text-white/55">Completion</span>
      </div>
    </div>
  );
}
