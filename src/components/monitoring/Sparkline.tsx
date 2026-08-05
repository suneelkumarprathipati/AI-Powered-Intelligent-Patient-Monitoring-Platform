import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

import type { Vitals } from "@/lib/monitoring";

type Props = {
  data: Vitals[];
  metric: keyof Omit<Vitals, "t">;
  color: string;
  height?: number;
};

/** Compact telemetry trace for one vital sign. */
export function Sparkline({ data, metric, color, height = 44 }: Props) {
  const series = data.slice(-45).map((v) => ({ t: v.t, value: v[metric] }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={series} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={1.75}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
