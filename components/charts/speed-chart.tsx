"use client";

import { useId } from "react";
import { Area, AreaChart, YAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";

export function SpeedChart({
  download,
  upload,
  className = "h-24 w-full",
}: {
  download: number[];
  upload: number[];
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const downGradient = `${uid}-down`;
  const upGradient = `${uid}-up`;
  const length = Math.max(download.length, upload.length);
  const series = Array.from({ length }, (_, index) => ({
    index,
    down: download[index] ?? 0,
    up: upload[index] ?? 0,
  }));
  const max = Math.max(10, ...download, ...upload) * 1.15;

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
            <linearGradient id={downGradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.42} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={upGradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.38} />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={[0, max]} width={0} />
          <Area
            type="monotone"
            dataKey="down"
            stroke="#34d399"
            strokeWidth={2}
            fill={`url(#${downGradient})`}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="up"
            stroke="#38bdf8"
            strokeWidth={2}
            fill={`url(#${upGradient})`}
            isAnimationActive={false}
          />
        </AreaChart>
      )}
    </SizedChart>
  );
}
