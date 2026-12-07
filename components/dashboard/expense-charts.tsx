import { formatAmount, paiseToAmount } from "@/lib/money";
import { formatDate, formatShortDate } from "@/lib/format";
import type {
  CategoryBreakdownItem,
  ExpenseTrendPoint,
} from "@/lib/dashboard/dal";

const PALETTE = [
  "var(--color-primary)",
  "var(--color-info)",
  "var(--color-warning)",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#64748b",
];

function colorFor(index: number) {
  return PALETTE[index % PALETTE.length];
}

function polarToCartesian(cx: number, cy: number, r: number, angle: number) {
  const rad = ((angle - 90) * Math.PI) / 180;

  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
) {
  // A full circle can't be drawn as a single arc.
  if (endAngle - startAngle >= 359.999) {
    const mid = startAngle + 180;
    const start = polarToCartesian(cx, cy, r, endAngle - 0.001);
    const middle = polarToCartesian(cx, cy, r, mid);
    const end = polarToCartesian(cx, cy, r, startAngle);

    return [
      "M",
      start.x,
      start.y,
      "A",
      r,
      r,
      0,
      1,
      0,
      middle.x,
      middle.y,
      "A",
      r,
      r,
      0,
      1,
      0,
      end.x,
      end.y,
    ].join(" ");
  }

  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return [
    "M",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArc,
    0,
    end.x,
    end.y,
  ].join(" ");
}

export function CategoryDonutChart({
  items,
  totalPaise,
}: {
  items: CategoryBreakdownItem[];
  totalPaise: number;
}) {
  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 72;
  const stroke = 26;

  const segments = items.reduce<
    Array<
      CategoryBreakdownItem & {
        color: string;
        percent: number;
        path: string;
      }
    >
  >((acc, item, index) => {
    const share = totalPaise > 0 ? item.totalPaise / totalPaise : 0;
    const cursor = acc.reduce((sum, s) => sum + s.totalPaise / (totalPaise || 1), 0);
    const startAngle = cursor * 360;
    const endAngle = (cursor + share) * 360;

    acc.push({
      ...item,
      color: colorFor(index),
      percent: Math.round(share * 100),
      path: share > 0 ? describeArc(cx, cy, radius, startAngle, endAngle) : "",
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative shrink-0">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label="Expense breakdown by category"
          className="shrink-0"
        >
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="var(--color-muted)"
            strokeWidth={stroke}
          />
          {segments.map((segment) =>
            segment.path ? (
              <path
                key={segment.categoryId ?? segment.name}
                d={segment.path}
                fill="none"
                stroke={segment.color}
                strokeWidth={stroke}
                strokeLinecap="butt"
              >
                <title>
                  {segment.name}: {formatAmount(paiseToAmount(segment.totalPaise))} (
                  {segment.percent}%)
                </title>
              </path>
            ) : null,
          )}
          <text
            x={cx}
            y={cy - 2}
            textAnchor="middle"
            className="fill-foreground text-[11px] font-medium"
          >
            Total
          </text>
          <text
            x={cx}
            y={cy + 16}
            textAnchor="middle"
            className="fill-foreground text-[13px] font-semibold"
          >
            {formatAmount(paiseToAmount(totalPaise))}
          </text>
        </svg>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-2.5" aria-label="Category totals">
        {segments.map((segment) => (
          <li
            key={segment.categoryId ?? segment.name}
            className="flex items-center gap-2.5 text-sm"
          >
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: segment.color }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">{segment.name}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {segment.percent}%
            </span>
            <span className="shrink-0 text-right font-medium tabular-nums">
              {formatAmount(paiseToAmount(segment.totalPaise))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SpendingTrendChart({ points }: { points: ExpenseTrendPoint[] }) {
  const width = 720;
  const height = 260;
  const margin = { top: 16, right: 16, bottom: 34, left: 56 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const maxPaise = points.reduce((max, p) => Math.max(max, p.totalPaise), 0);
  const safeMax = maxPaise > 0 ? maxPaise : 1;
  // Nice round-ish ticks.
  const tickCount = 4;
  const rawStep = safeMax / tickCount;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep || 1));
  const niceStep = Math.max(1, Math.ceil(rawStep / magnitude) * magnitude);
  const chartMax = niceStep * tickCount;

  const yFor = (paise: number) =>
    margin.top + innerH - (paise / chartMax) * innerH;

  const n = points.length;
  const band = innerW / Math.max(n, 1);
  const barWidth = Math.max(10, Math.min(56, band * 0.58));

  const xFor = (index: number) => margin.left + index * band + band / 2;

  const linePoints = points
    .map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.totalPaise).toFixed(1)}`)
    .join(" ");

  const areaPoints = [
    `${xFor(0).toFixed(1)},${(margin.top + innerH).toFixed(1)}`,
    ...points.map(
      (p, i) => `${xFor(i).toFixed(1)},${yFor(p.totalPaise).toFixed(1)}`,
    ),
    `${xFor(n - 1).toFixed(1)},${(margin.top + innerH).toFixed(1)}`,
  ].join(" ");

  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => i * niceStep);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Daily spending trend"
        className="min-w-[420px] w-full"
      >
        <defs>
          <linearGradient id="spendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Y grid + labels */}
        {yTicks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={margin.left}
                x2={margin.left + innerW}
                y1={y}
                y2={y}
                stroke="var(--color-border)"
                strokeDasharray={tick === 0 ? undefined : "4 4"}
              />
              <text
                x={margin.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {formatCompactAmount(tick)}
              </text>
            </g>
          );
        })}

        {/* Area + line */}
        <polygon points={areaPoints} fill="url(#spendArea)" />
        <polyline
          points={linePoints}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Bars + points + x labels */}
        {points.map((point, i) => {
          const x = xFor(i);
          const y = yFor(point.totalPaise);
          const barH = margin.top + innerH - y;
          const amount = formatAmount(paiseToAmount(point.totalPaise));
          const label =
            n > 10 ? (i % Math.ceil(n / 8) === 0 ? formatShortDate(point.date) : "") : formatShortDate(point.date);

          return (
            <g key={point.date}>
              <rect
                x={x - barWidth / 2}
                y={y}
                width={barWidth}
                height={Math.max(0, barH)}
                rx="4"
                fill="var(--color-primary)"
                fillOpacity="0.18"
              >
                <title>
                  {formatDate(point.date)}: {amount}
                </title>
              </rect>
              <circle
                cx={x}
                cy={y}
                r="3.5"
                fill="var(--color-primary)"
                stroke="var(--color-card)"
                strokeWidth="2"
              >
                <title>
                  {formatDate(point.date)}: {amount}
                </title>
              </circle>
              {label ? (
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[10px]"
                >
                  {label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function formatCompactAmount(paise: number) {
  if (paise === 0) return "₹0";
  const rupees = paise / 100;

  if (rupees >= 100000) {
    const lakhs = rupees / 100000;
    return `₹${lakhs % 1 === 0 ? lakhs.toFixed(0) : lakhs.toFixed(1)}L`;
  }
  if (rupees >= 1000) {
    const k = rupees / 1000;
    return `₹${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }

  return `₹${rupees % 1 === 0 ? rupees.toFixed(0) : rupees.toFixed(0)}`;
}
