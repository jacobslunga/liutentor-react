import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PassRatePoint } from "@/lib/course-stats";

const MAX_YEAR_LABELS = 10;

/** Pass rates from fewer students say little, so those bars are toned down. */
const SMALL_GROUP = 10;

const dateFormatter = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

interface ChartPoint extends PassRatePoint {
  index: number;
  rate: number;
  small: boolean;
  fill: string;
}

export function CourseStatsPassRate({
  points,
  average,
}: {
  points: PassRatePoint[];
  average: number;
}) {
  const data = useMemo(
    () =>
      points
        .filter(
          (p): p is PassRatePoint & { rate: number } => p.rate !== undefined,
        )
        .map((p, index): ChartPoint => {
          const small = p.students > 0 && p.students < SMALL_GROUP;
          return {
            ...p,
            index,
            small,
            fill: small ? "var(--grade-u)" : "var(--brand)",
          };
        }),
    [points],
  );

  // Label the first exam of each year.
  const yearLabels = useMemo(() => {
    const starts: { index: number; year: string }[] = [];
    for (const { index, date } of data) {
      const year = date.slice(0, 4);
      if (starts.at(-1)?.year !== year) starts.push({ index, year });
    }
    const step = Math.ceil(starts.length / MAX_YEAR_LABELS);
    return new Map(
      starts.filter((_, i) => i % step === 0).map((y) => [y.index, y.year]),
    );
  }, [data]);

  return (
    <div className="flex flex-col gap-3">
      <div
        role="img"
        aria-label={`Andel godkända per tentatillfälle: ${data
          .map((p) => `${p.date} ${p.rate.toFixed(0)} %`)
          .join(", ")}. Snitt ${Math.round(average)} %.`}
        className="h-64 w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-layer]:outline-hidden [&_.recharts-surface]:outline-hidden"
      >
        <ResponsiveContainer initialDimension={{ width: 320, height: 256 }}>
          <BarChart
            data={data}
            margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
            barCategoryGap={data.length > 40 ? 1 : "15%"}
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeOpacity={0.6}
            />
            <XAxis
              dataKey="index"
              ticks={[...yearLabels.keys()]}
              tickFormatter={(i: number) => yearLabels.get(i) ?? ""}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v: number) => `${v}%`}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={<PassRateTooltip />}
            />
            <Bar
              dataKey="rate"
              radius={[3, 3, 0, 0]}
              maxBarSize={40}
              isAnimationActive={false}
            />
            <ReferenceLine
              y={average}
              stroke="var(--foreground)"
              strokeDasharray="4 3"
              strokeOpacity={0.6}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-4 border-t border-dashed border-foreground/60"
          />
          Snitt {Math.round(average)}%
        </span>
        {data.some((p) => p.small) && (
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-xs bg-(--grade-u)"
            />
            Färre än {SMALL_GROUP} skrivande
          </span>
        )}
      </div>
    </div>
  );
}

function PassRateTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: ChartPoint }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="min-w-40 rounded-md border bg-background px-3 py-2.5 text-xs shadow">
      <div className="text-[10px] font-semibold text-muted-foreground uppercase">
        {dateFormatter.format(new Date(point.timestamp))}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="text-lg leading-none font-semibold">
          {point.rate.toFixed(1)}%
        </span>
        <span className="text-muted-foreground">godkända</span>
      </div>
      <div className="mt-1.5 text-muted-foreground">
        {point.names.join(" · ")}
      </div>
      {point.students > 0 && (
        <div className="text-muted-foreground">
          {point.students.toLocaleString("sv-SE")}{" "}
          {point.students === 1 ? "student" : "studenter"}
        </div>
      )}
    </div>
  );
}
