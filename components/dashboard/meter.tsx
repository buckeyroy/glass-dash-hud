export function Meter({
  value,
  max = 100,
  color = "from-cyan-400 to-fuchsia-500",
}: {
  value: number;
  max?: number;
  color?: string;
}) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full bg-gradient-to-r ${color} transition-[width] duration-700`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
